import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ClerkAuthGuard } from '../auth/clerk-auth.guard';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { OrgRoleGuard } from './guards/org-role.guard';
import { TeamInvitesController } from './invites/team-invites.controller';
import { InviteAcceptController } from './invites/invite-accept.controller';
import { TeamInvitesService } from './invites/team-invites.service';

// imports: [UsersModule] + ClerkAuthGuard as a local provider — proven
// fix for the DI issue from last session. UsersModule is @Global() now
// too (see users.module.ts), which should make this belt-and-suspenders
// rather than strictly required, but keeping the explicit pattern here
// since it's the one actually confirmed working against a real app boot.
@Module({
  imports: [UsersModule],
  controllers: [
    OrganizationsController,
    TeamInvitesController,
    InviteAcceptController,
  ],
  providers: [
    OrganizationsService,
    OrgRoleGuard,
    ClerkAuthGuard,
    TeamInvitesService,
  ],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
