import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import type { User } from '@prisma/client';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { CurrentUser } from '../../auth/current-user.decorator';
import { TeamInvitesService } from './team-invites.service';

// Deliberately its own controller, not nested under
// /organizations/:organizationId — OrgRoleGuard requires an EXISTING
// Membership, and by definition you don't have one yet when accepting.
// ClerkAuthGuard alone is the right amount of protection here: prove who
// you are: the service itself checks whether the invite is actually for
// that email.
@Controller('invites')
@UseGuards(ClerkAuthGuard)
export class InviteAcceptController {
  constructor(private readonly teamInvitesService: TeamInvitesService) {}

  @Post(':token/accept')
  accept(@Param('token') token: string, @CurrentUser() user: User) {
    return this.teamInvitesService.accept(token, user);
  }
}
