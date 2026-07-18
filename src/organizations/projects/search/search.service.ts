import { Injectable } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';

const DEFAULT_LIMIT = 10;

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  // Not a new access surface, same as DashboardService: scope to
  // getVisibleProjectIds first (OWNER/ADMIN: every project in the org,
  // MEMBER: only assigned), then search only within that set. A MEMBER
  // searching "invoice" must never surface a task title from a project
  // they aren't assigned to just because the word matched — that would
  // be a real tenant-isolation leak via a side channel, not a UI bug.
  async search(
    organizationId: string,
    membershipId: string,
    role: OrgRole,
    q: string,
    limit = DEFAULT_LIMIT,
  ) {
    const projectIds = await this.projectsService.getVisibleProjectIds(
      organizationId,
      membershipId,
      role,
    );
    if (projectIds.length === 0) return { projects: [], tasks: [] };

    const textFilter = { contains: q, mode: 'insensitive' as const };

    const [projects, tasks] = await Promise.all([
      this.prisma.project.findMany({
        where: {
          id: { in: projectIds },
          OR: [{ name: textFilter }, { description: textFilter }],
        },
        include: { client: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.task.findMany({
        where: {
          projectId: { in: projectIds },
          OR: [{ title: textFilter }, { description: textFilter }],
        },
        include: {
          assignee: {
            include: { user: { select: { id: true, name: true } } },
          },
          project: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);

    return { projects, tasks };
  }
}
