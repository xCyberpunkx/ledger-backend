import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { ActivityService } from './activity.service';
import { ProjectsService } from '../projects.service';

// Viewing the timeline isn't more sensitive than viewing the tasks/
// files/comments it's describing — same assertAccess gate as everywhere
// else, no extra @Roles() layer. assertAccess is called here rather
// than inside ActivityService to avoid a circular import: ActivityModule
// is imported BY ProjectsModule (for TasksService), so ActivityService
// can't also depend on ProjectsService without a cycle. This controller
// is registered directly in ProjectsModule (like Tasks/Milestones), so
// it can inject both without that problem.
@Controller('organizations/:organizationId/projects/:projectId/activity')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class ActivityController {
  constructor(
    private readonly activityService: ActivityService,
    private readonly projectsService: ProjectsService,
  ) {}

  @Get()
  async findAll(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
    @Query('cursor') cursor?: string,
    @Query('take') take?: string,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
    return this.activityService.findAll(
      projectId,
      cursor,
      take ? Number(take) : undefined,
    );
  }
}
