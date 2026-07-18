import { Module } from '@nestjs/common';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';

@Module({
  imports: [UsersModule, ProjectsModule],
  controllers: [CommentsController],
  providers: [CommentsService, ClerkAuthGuard],
})
export class CommentsModule {}
