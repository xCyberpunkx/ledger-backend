import { Module } from '@nestjs/common';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ActivityModule } from '../activity/activity.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { CloudinaryService } from './cloudinary.service';

@Module({
  imports: [UsersModule, ProjectsModule, ActivityModule],
  controllers: [FilesController],
  providers: [FilesService, CloudinaryService, ClerkAuthGuard, OrgRoleGuard],
})
export class FilesModule {}
