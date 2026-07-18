import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { Roles } from '../decorators/roles.decorator';
import { PortalInviteService } from './portal-invite.service';

@Controller(
  'organizations/:organizationId/clients/:clientId/projects/:projectId/portal-invites',
)
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class PortalInviteController {
  constructor(private readonly portalInviteService: PortalInviteService) {}

  @Post()
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  create(
    @Param('organizationId') organizationId: string,
    @Param('clientId') clientId: string,
    @Param('projectId') projectId: string,
  ) {
    return this.portalInviteService.createInvite(
      organizationId,
      clientId,
      projectId,
    );
  }
}
