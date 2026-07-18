import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskFilterDto } from './dto/task-filter.dto';

// No class-level @Roles() — tasks are the day-to-day work a MEMBER is
// assigned to a project to do, not an administrative resource like
// Clients. ProjectsService.assertAccess (called inside every method) is
// the actual gate: OWNER/ADMIN always, MEMBER only if assigned.
@Controller('organizations/:organizationId/projects/:projectId/tasks')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasksService.create(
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
    @Query() filters: TaskFilterDto,
  ) {
    return this.tasksService.findAll(
      organizationId,
      projectId,
      membership.id,
      membership.role,
      filters,
    );
  }

  @Get(':taskId')
  findOne(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.tasksService.findOne(
      organizationId,
      projectId,
      taskId,
      membership.id,
      membership.role,
    );
  }

  @Patch(':taskId')
  update(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(
      organizationId,
      projectId,
      taskId,
      membership.id,
      membership.role,
      dto,
    );
  }

  @Delete(':taskId')
  remove(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.tasksService.remove(
      organizationId,
      projectId,
      taskId,
      membership.id,
      membership.role,
    );
  }
}
