import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Membership, OrgRole } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { Roles } from '../../decorators/roles.decorator';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { MilestonesService } from './milestones.service';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';

@Controller('organizations/:organizationId/projects/:projectId/milestones')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class MilestonesController {
  constructor(private readonly milestonesService: MilestonesService) {}

  @Post()
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  create(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.milestonesService.create(
      organizationId,
      projectId,
      membership.id,
      membership.role,
      dto,
    );
  }

  @Get()
  findAll(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.milestonesService.findAll(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
  }

  @Patch(':milestoneId')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  update(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('milestoneId') milestoneId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.milestonesService.update(
      organizationId,
      projectId,
      milestoneId,
      membership.id,
      membership.role,
      dto,
    );
  }

  @Delete(':milestoneId')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  remove(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('milestoneId') milestoneId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.milestonesService.remove(
      organizationId,
      projectId,
      milestoneId,
      membership.id,
      membership.role,
    );
  }
}
