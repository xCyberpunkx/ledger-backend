import { Injectable } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';

const DEFAULT_STALE_DAYS = 7;

export interface ProjectHealth {
  id: string;
  name: string;
  client: { id: string; name: string };
  overdueTaskCount: number;
  lastActivityAt: Date | null;
  isStale: boolean;
  isAtRisk: boolean;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  // Deliberately NOT a separate access surface. findAll already decides
  // exactly which projects this membership can see (OWNER/ADMIN: all,
  // MEMBER: assigned only) — the dashboard is that same list with two
  // real aggregates attached, not a different query with its own rules
  // that could quietly drift out of sync with PROJECT-03.
  async getDashboard(
    organizationId: string,
    membershipId: string,
    role: OrgRole,
    staleDays = DEFAULT_STALE_DAYS,
  ): Promise<ProjectHealth[]> {
    const projects = await this.projectsService.findAll(
      organizationId,
      membershipId,
      role,
    );
    if (projects.length === 0) return [];

    const projectIds = projects.map((p) => p.id);
    const now = new Date();
    const staleCutoff = new Date(now.getTime() - staleDays * 24 * 60 * 60 * 1000);

    // Two grouped aggregates instead of N+1 per-project queries — cheap
    // now, would be a real problem once an org has dozens of projects.
    const [overdueGroups, lastActivityGroups] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['projectId'],
        where: {
          projectId: { in: projectIds },
          dueDate: { lt: now },
          status: { not: 'DONE' },
        },
        _count: { _all: true },
      }),
      this.prisma.activityEvent.groupBy({
        by: ['projectId'],
        where: { projectId: { in: projectIds } },
        _max: { createdAt: true },
      }),
    ]);

    const overdueByProject = new Map(
      overdueGroups.map((g) => [g.projectId, g._count._all]),
    );
    const lastActivityByProject = new Map(
      lastActivityGroups.map((g) => [g.projectId, g._max.createdAt]),
    );

    return projects.map((project) => {
      const overdueTaskCount = overdueByProject.get(project.id) ?? 0;
      const lastActivityAt = lastActivityByProject.get(project.id) ?? null;
      // Stale means "no real activity recently" — a project with zero
      // ActivityEvents ever is stale by definition, not an edge case to
      // special-case around.
      const isStale = !lastActivityAt || lastActivityAt < staleCutoff;
      const isAtRisk = overdueTaskCount > 0 || isStale;

      return {
        id: project.id,
        name: project.name,
        client: project.client,
        overdueTaskCount,
        lastActivityAt,
        isStale,
        isAtRisk,
      };
    });
  }
}
