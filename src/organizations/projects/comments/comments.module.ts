import { Module } from '@nestjs/common';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ActivityModule } from '../activity/activity.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';

@Module({
  imports: [UsersModule, ProjectsModule, ActivityModule],
  controllers: [CommentsController],
  providers: [CommentsService, ClerkAuthGuard, OrgRoleGuard],
})
export class CommentsModule {}
