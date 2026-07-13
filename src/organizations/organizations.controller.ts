import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { ClerkAuthGuard } from '../auth/clerk-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { OrgRoleGuard } from './guards/org-role.guard';
import { Roles } from './decorators/roles.decorator';
import type { User } from '@prisma/client';

// ClerkAuthGuard at the controller level: every route here requires a
// signed-in user. OrgRoleGuard is added per-route below, only where a
// specific organization is in scope — creating/listing "my orgs" doesn't
// need it, reading inside one specific org does.
@Controller('organizations')
@UseGuards(ClerkAuthGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateOrganizationDto) {
    return this.organizationsService.create(user.id, dto.name);
  }

  @Get()
  findAll(@CurrentUser() user: User) {
    return this.organizationsService.findAllForUser(user.id);
  }

  @Get(':organizationId')
  @UseGuards(OrgRoleGuard)
  findOne(@Param('organizationId') organizationId: string) {
    return this.organizationsService.findOne(organizationId);
  }

  // OWNER/ADMIN only — a MEMBER shouldn't see the full roster of who
  // else is in the org, only what they're assigned to (that's
  // ProjectAssignment's job, coming in V2).
  @Get(':organizationId/members')
  @UseGuards(OrgRoleGuard)
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  findMembers(@Param('organizationId') organizationId: string) {
    return this.organizationsService.findMembers(organizationId);
  }
}
