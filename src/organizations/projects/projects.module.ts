import { Module } from '@nestjs/common';
import { UsersModule } from '../../users/users.module';
import { ActivityModule } from './activity/activity.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { MilestonesController } from './milestones/milestones.controller';
import { MilestonesService } from './milestones/milestones.service';
import { TasksController } from './tasks/tasks.controller';
import { TasksService } from './tasks/tasks.service';
import { ActivityController } from './activity/activity.controller';
import { DashboardController } from './dashboard/dashboard.controller';
import { DashboardService } from './dashboard/dashboard.service';
import { SearchController } from './search/search.controller';
import { SearchService } from './search/search.service';

// Tasks/Milestones/Activity/Dashboard/Search all live here directly,
// not in their own modules — each needs ProjectsService injected
// (assertAccess, or the visibility scoping it wraps via
// getVisibleProjectIds), which is already exported here; a separate
// module would just re-import this one for that anyway. ActivityModule
// is imported for TasksService (which emits ActivityEvent rows on
// status change) and for ActivityController (which reads them back).
@Module({
  imports: [UsersModule, ActivityModule],
  controllers: [
    ProjectsController,
    MilestonesController,
    TasksController,
    ActivityController,
    DashboardController,
    SearchController,
  ],
  providers: [
    ProjectsService,
    ClerkAuthGuard,
    OrgRoleGuard,
    MilestonesService,
    TasksService,
    DashboardService,
    SearchService,
  ],
  exports: [ProjectsService],
})
export class ProjectsModule {}
