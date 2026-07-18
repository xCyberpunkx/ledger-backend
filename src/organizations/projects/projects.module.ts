import { Module } from '@nestjs/common';
import { UsersModule } from '../../users/users.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { MilestonesController } from './milestones/milestones.controller';
import { MilestonesService } from './milestones/milestones.service';
import { TasksController } from './tasks/tasks.controller';
import { TasksService } from './tasks/tasks.service';

// Extending ProjectsModule directly rather than creating separate
// TasksModule/MilestonesModule — both new services need ProjectsService
// injected (for assertAccess), which is already exported here. A fresh
// module would just re-import ProjectsModule for that anyway, plus redo
// the UsersModule + local ClerkAuthGuard DI dance for no real benefit.
@Module({
  imports: [UsersModule],
  controllers: [ProjectsController, MilestonesController, TasksController],
  providers: [ProjectsService, ClerkAuthGuard, MilestonesService, TasksService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
