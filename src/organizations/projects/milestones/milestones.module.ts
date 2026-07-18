import { Module } from '@nestjs/common';
import { MilestonesController } from './milestones.controller';
import { MilestonesService } from './milestones.service';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';

@Module({
  imports: [UsersModule, ProjectsModule],
  controllers: [MilestonesController],
  providers: [MilestonesService, ClerkAuthGuard, OrgRoleGuard],
})
export class MilestonesModule {}
