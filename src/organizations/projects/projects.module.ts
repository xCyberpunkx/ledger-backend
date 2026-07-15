import { Module } from '@nestjs/common';
import { UsersModule } from '../../users/users.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [UsersModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ClerkAuthGuard],
  exports: [ProjectsService],
})
export class ProjectsModule {}
