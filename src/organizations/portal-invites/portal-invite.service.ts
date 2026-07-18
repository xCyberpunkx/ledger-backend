import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InviteStatus } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../../email/email.service';

const INVITE_TTL_DAYS = 14;

@Injectable()
export class PortalInviteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async createInvite(organizationId: string, clientId: string, projectId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, organizationId },
    });
    if (!client) throw new NotFoundException('Client not found');

    if (!client.email) {
      throw new BadRequestException(
        'This client has no email on file — add one before sending a portal invite',
      );
    }

    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId, clientId },
    });
    if (!project) {
      throw new NotFoundException('Project not found for this client');
    }

    const existing = await this.prisma.clientPortalInvite.findFirst({
      where: { clientId, projectId, status: InviteStatus.PENDING },
    });
    if (existing) {
      throw new ConflictException(
        'An invite is already pending for this client and project',
      );
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    const invite = await this.prisma.clientPortalInvite.create({
      data: {
        clientId,
        projectId,
        tokenHash,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
      },
    });

    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });

    const acceptUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:3000'}/portal/accept?token=${rawToken}`;
    const { delivered } = await this.email.send({
      to: client.email,
      subject: `You've been invited to view "${project.name}" on Ledger`,
      text: `${organization.name} has invited you to view the progress of "${project.name}" on Ledger.\n\nAccept your invite: ${acceptUrl}\n\nThis link expires in ${INVITE_TTL_DAYS} days.`,
      html: `<p><strong>${organization.name}</strong> has invited you to view the progress of <strong>${project.name}</strong> on Ledger.</p><p><a href="${acceptUrl}">Accept your invite</a></p><p>This link expires in ${INVITE_TTL_DAYS} days.</p>`,
    });

    // Raw token only comes back in the response when the email genuinely
    // didn't go out (Resend unconfigured) — mirrors EmailService's own
    // degrade-to-something-testable behavior. Once Resend is live, the
    // link exists in exactly one place: the client's inbox.
    return {
      inviteId: invite.id,
      expiresAt: invite.expiresAt,
      emailSent: delivered,
      ...(delivered ? {} : { token: rawToken }),
    };
  }
}
