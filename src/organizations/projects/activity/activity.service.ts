import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

type ActorType = 'MEMBERSHIP' | 'CLIENT' | 'SYSTEM';

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  // Single write path — every emission point calls this, not
  // prisma.activityEvent.create directly.
  async record(
    projectId: string,
    type: string,
    actorType: ActorType,
    actorId: string | null,
    metadata?: Prisma.InputJsonValue,
  ) {
    return this.prisma.activityEvent.create({
      data: { projectId, type, actorType, actorId, metadata },
    });
  }

  // Cursor pagination (id-based, newest first) rather than returning
  // the whole history unbounded — cheap to add now, painful to retrofit
  // once a project has months of events. `take` is capped at 100 so a
  // crafted request can't force an unbounded query.
  //
  // actorId isn't a Prisma relation on ActivityEvent (deliberately —
  // the log should survive the Membership it references being deleted
  // later), so actor names can't come from a Prisma `include` the way
  // TASK_INCLUDE/FILE_INCLUDE resolve them. Resolved here instead with
  // one batched Membership lookup per page, keyed by the distinct
  // actorIds actually present — never falls back to N+1.
  async findAll(projectId: string, cursor?: string, take = 20) {
    const capped = Math.min(Math.max(take, 1), 100);

    const events = await this.prisma.activityEvent.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: capped + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = events.length > capped;
    const page = hasMore ? events.slice(0, capped) : events;

    const membershipIds = [
      ...new Set(
        page
          .filter((e) => e.actorType === 'MEMBERSHIP' && e.actorId)
          .map((e) => e.actorId as string),
      ),
    ];
    const memberships = membershipIds.length
      ? await this.prisma.membership.findMany({
          where: { id: { in: membershipIds } },
          include: { user: { select: { name: true } } },
        })
      : [];
    const nameById = new Map(memberships.map((m) => [m.id, m.user.name]));

    const items = page.map((e) => ({
      ...e,
      actorName:
        e.actorType === 'MEMBERSHIP' && e.actorId
          ? (nameById.get(e.actorId) ?? 'Unknown')
          : null,
    }));

    return { items, nextCursor: hasMore ? page[page.length - 1].id : null };
  }
}
