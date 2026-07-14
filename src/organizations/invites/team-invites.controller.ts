import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import type { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { CurrentMembership } from '../decorators/current-membership.decorator';
import { Roles } from '../decorators/roles.decorator';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { CreateInviteDto } from './dto/create-invite.dto';
import { TeamInvitesService } from './team-invites.service';

@Controller('organizations/:organizationId/invites')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
@Roles(OrgRole.OWNER, OrgRole.ADMIN)
export class TeamInvitesController {
  constructor(private readonly teamInvitesService: TeamInvitesService) {}

  @Post()
  create(
    @Param('organizationId') organizationId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: CreateInviteDto,
  ) {
    return this.teamInvitesService.create(
      organizationId,
      membership.id,
      dto.email,
      dto.role,
    );
  }

  @Get()
  findAll(@Param('organizationId') organizationId: string) {
    return this.teamInvitesService.listForOrg(organizationId);
  }
}
