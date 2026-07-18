import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { DashboardService } from './dashboard.service';
import { DashboardQueryDto } from './dto/dashboard-query.dto';

// Sits at the org level (organizations/:organizationId/dashboard), same
// as ProjectsController itself — not nested under a single project,
// since the whole point is a cross-project view. No class-level
// @Roles(): any org member gets a dashboard, it's just scoped to
// whichever projects DashboardService.getDashboard decides they can see.
@Controller('organizations/:organizationId/dashboard')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getDashboard(
    @Param('organizationId') organizationId: string,
    @CurrentMembership() membership: Membership,
    @Query() query: DashboardQueryDto,
  ) {
    return this.dashboardService.getDashboard(
      organizationId,
      membership.id,
      membership.role,
      query.staleDays,
    );
  }
}
