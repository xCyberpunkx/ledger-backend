import { Module } from '@nestjs/common';
import { UsersModule } from '../../users/users.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';

// Same Gotcha #1 pattern as PortalInvitesModule: imports UsersModule
// AND registers ClerkAuthGuard locally, since it's the only guard
// this module uses (no OrgRoleGuard — Clients have no Membership).
@Module({
  imports: [UsersModule],
  controllers: [PortalController],
  providers: [PortalService, ClerkAuthGuard],
})
export class PortalModule {}
