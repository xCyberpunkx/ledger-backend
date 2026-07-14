import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InviteStatus, OrgRole, Prisma, User } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../../email/email.service';

const INVITE_TTL_DAYS = 7;

@Injectable()
export class TeamInvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async create(
    organizationId: string,
    invitedByMembershipId: string,
    email: string,
    role: OrgRole = OrgRole.MEMBER,
  ) {
    const normalizedEmail = email.toLowerCase().trim();

    // Someone already a member isn't "invited" — that's a role change,
    // a different feature, not this one.
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      const existingMembership = await this.prisma.membership.findUnique({
        where: {
          userId_organizationId: { userId: existingUser.id, organizationId },
        },
      });
      if (existingMembership) {
        throw new ConflictException(
          'This person is already a member of this organization',
        );
      }
    }

    const expiresAt = new Date(
      Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    const token = randomBytes(24).toString('base64url');

    const existingInvite = await this.prisma.teamInvite.findUnique({
      where: {
        organizationId_email: { organizationId, email: normalizedEmail },
      },
    });

    let invite;
    if (existingInvite) {
      if (
        existingInvite.status === InviteStatus.PENDING &&
        existingInvite.expiresAt > new Date()
      ) {
        throw new ConflictException(
          'An invite is already pending for this email',
        );
      }
      // EXPIRED, REVOKED, or a stale ACCEPTED row (e.g. they left and are
      // being re-invited) — reissue on the SAME row rather than violate
      // @@unique([organizationId, email]) with a second insert.
      invite = await this.prisma.teamInvite.update({
        where: { id: existingInvite.id },
        data: {
          status: InviteStatus.PENDING,
          token,
          expiresAt,
          role,
          invitedBy: invitedByMembershipId,
        },
      });
    } else {
      invite = await this.prisma.teamInvite.create({
        data: {
          organizationId,
          email: normalizedEmail,
          role,
          token,
          expiresAt,
          invitedBy: invitedByMembershipId,
        },
      });
    }

    // Fire-and-log, not fire-and-forget-silently: EmailService itself
    // never throws (it logs and returns delivered:false on failure), so
    // this can't take down invite creation if Resend has a bad day — but
    // we still await it so the log line lands before the request ends.
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    const acceptUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:3000'}/accept-invite/${token}`;
    await this.email.send({
      to: normalizedEmail,
      subject: `You've been invited to ${organization.name} on Ledger`,
      text: `You've been invited to join ${organization.name} on Ledger.\n\nAccept your invite: ${acceptUrl}\n\nThis link expires in ${INVITE_TTL_DAYS} days.`,
      html: `<p>You've been invited to join <strong>${organization.name}</strong> on Ledger.</p><p><a href="${acceptUrl}">Accept your invite</a></p><p>This link expires in ${INVITE_TTL_DAYS} days.</p>`,
    });

    return invite;
  }

  listForOrg(organizationId: string) {
    return this.prisma.teamInvite.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async accept(token: string, currentUser: User) {
    const invite = await this.prisma.teamInvite.findUnique({
      where: { token },
    });
    if (!invite) throw new NotFoundException('Invite not found');

    if (invite.expiresAt < new Date()) {
      if (invite.status !== InviteStatus.EXPIRED) {
        await this.prisma.teamInvite.update({
          where: { id: invite.id },
          data: { status: InviteStatus.EXPIRED },
        });
      }
      throw new ForbiddenException('This invite has expired');
    }

    if (invite.status !== InviteStatus.PENDING) {
      throw new ForbiddenException('This invite is no longer valid');
    }

    // The actual AC: accepting requires signing in with THAT email via
    // Clerk. Not "any signed-in user can accept" — the invite is bound
    // to an email, and Clerk already told us who's signed in.
    if (invite.email.toLowerCase() !== currentUser.email.toLowerCase()) {
      throw new ForbiddenException(
        `This invite was sent to ${invite.email}. Sign in with that email to accept it.`,
      );
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Idempotent: a double-click or retry shouldn't crash on the
      // Membership unique constraint — just accept the invite either way.
      const existingMembership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: currentUser.id,
            organizationId: invite.organizationId,
          },
        },
      });
      if (!existingMembership) {
        await tx.membership.create({
          data: {
            userId: currentUser.id,
            organizationId: invite.organizationId,
            role: invite.role,
          },
        });
      }
      await tx.teamInvite.update({
        where: { id: invite.id },
        data: { status: InviteStatus.ACCEPTED },
      });
      return tx.organization.findUniqueOrThrow({
        where: { id: invite.organizationId },
      });
    });
  }
}
