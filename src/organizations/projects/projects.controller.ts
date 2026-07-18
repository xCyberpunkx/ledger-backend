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
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../guards/org-role.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentMembership } from '../decorators/current-membership.decorator';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';

// No class-level @Roles() — unlike ClientsController. This is
// intentional: PROJECT-03's scoping happens INSIDE the service (see
// ProjectsService.findAll/findOne), not by blocking the route for
// certain roles. Any org member passes OrgRoleGuard here; write actions
// (create/update/delete/assign) still get @Roles(OWNER, ADMIN) per-method.
@Controller('organizations/:organizationId/projects')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(organizationId, dto);
  }

  @Get()
  findAll(
    @Param('organizationId') organizationId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.projectsService.findAll(
      organizationId,
      membership.id,
      membership.role,
    );
  }

  @Get(':projectId')
  findOne(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.projectsService.findOne(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
  }

  @Patch(':projectId')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  update(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(organizationId, projectId, dto);
  }

  @Delete(':projectId')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  remove(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
  ) {
    return this.projectsService.remove(organizationId, projectId);
  }

  @Get(':projectId/assignable-members')
  getAssignableMembers(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.projectsService.getAssignableMembers(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
  }

  @Post(':projectId/assignments')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  assign(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.projectsService.assign(organizationId, projectId, dto);
  }

  @Get(':projectId/assignments')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  listAssignments(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
  ) {
    return this.projectsService.listAssignments(organizationId, projectId);
  }

  @Delete(':projectId/assignments/:assignmentId')
  @Roles(OrgRole.OWNER, OrgRole.ADMIN)
  unassign(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('assignmentId') assignmentId: string,
  ) {
    return this.projectsService.unassign(
      organizationId,
      projectId,
      assignmentId,
    );
  }
}
