import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ActivityModule } from '../activity/activity.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';

@Module({
  imports: [UsersModule, ProjectsModule, ActivityModule],
  controllers: [TasksController],
  providers: [TasksService, ClerkAuthGuard, OrgRoleGuard],
})
export class TasksModule {}
