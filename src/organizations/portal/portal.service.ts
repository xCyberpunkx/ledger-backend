import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InviteStatus, Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

// Matches the exact `include` shape used in getAccessibleProjects below —
// kept next to the method that needs it rather than in a shared types
// file, since nothing else references this shape yet. This is what was
// missing before: without it, invites.map((i) => ...) has no way to
// infer `i`, hence the implicit-any under strict mode.
type InviteWithProject = Prisma.ClientPortalInviteGetPayload<{
  include: {
    project: {
      include: {
        client: { select: { id: true; name: true } };
        organization: { select: { id: true; name: true; slug: true } };
      };
    };
  };
}>;

@Injectable()
export class PortalService {
  constructor(private readonly prisma: PrismaService) {}

  // Accepting requires being signed in as the exact email the invite's
  // Client record has on file — same rule TeamInvite enforces for team
  // members, applied to Client.email since ClientPortalInvite has no
  // dedicated email field of its own.
  async acceptInvite(rawToken: string, userId: string, userEmail: string) {
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const invite = await this.prisma.clientPortalInvite.findUnique({
      where: { tokenHash },
      include: { client: true },
    });

    // Same non-disclosure principle as everywhere else: "doesn't
    // exist," "already used," and "expired" don't need to be
    // distinguished for someone probing a token that isn't theirs —
    // but a real invitee needs SOME signal to know to ask for a new
    // one, so expired gets its own message; not-found/used share one.
    if (!invite || invite.status !== InviteStatus.PENDING) {
      throw new NotFoundException('Invite not found or already used');
    }
    if (invite.expiresAt < new Date()) {
      throw new NotFoundException('Invite has expired');
    }
    if (invite.client.email?.toLowerCase() !== userEmail.toLowerCase()) {
      throw new ForbiddenException(
        'Sign in with the email this invite was sent to',
      );
    }

    // Client.userId is set only on first acceptance ever — accepting a
    // second project's invite later just adds another ACCEPTED invite
    // row, no re-linking needed.
    await this.prisma.$transaction([
      this.prisma.client.update({
        where: { id: invite.clientId },
        data: { userId: invite.client.userId ?? userId },
      }),
      this.prisma.clientPortalInvite.update({
        where: { id: invite.id },
        data: { status: InviteStatus.ACCEPTED, acceptedAt: new Date() },
      }),
    ]);

    return { projectId: invite.projectId };
  }

  // Every project this User has an ACCEPTED invite for, aggregated
  // across however many Client rows they're linked to (one per org
  // they're a client of — the same person could be a client of two
  // separate agencies both running Ledger). This is the portal
  // equivalent of a team member's org switcher, but keyed off portal
  // access instead of Membership.
  async getAccessibleProjects(userId: string) {
    const invites = await this.prisma.clientPortalInvite.findMany({
      where: { status: InviteStatus.ACCEPTED, client: { userId } },
      include: {
        project: {
          include: {
            client: { select: { id: true, name: true } },
            organization: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });
    return invites.map((i: InviteWithProject) => i.project);
  }

  // The actual deny-test-critical check: does THIS user have an
  // ACCEPTED invite for THIS exact project? Same 404-not-403 principle
  // as ProjectsService.assertAccess — a client probing a project id
  // that isn't theirs gets "not found," never a signal it exists but
  // belongs to someone else. Reused by every portal child resource
  // (milestones/tasks/files/comments — the next slice) exactly the way
  // ProjectsService.assertAccess is reused today.
  async assertProjectAccess(userId: string, projectId: string) {
    const invite = await this.prisma.clientPortalInvite.findFirst({
      where: { projectId, status: InviteStatus.ACCEPTED, client: { userId } },
      include: {
        project: {
          include: { client: { select: { id: true, name: true } } },
        },
      },
    });
    if (!invite) throw new NotFoundException('Project not found');
    return invite.project;
  }
}
