import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';
import { ActivityService } from '../activity/activity.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskFilterDto } from './dto/task-filter.dto';

// Embeds the assignee's name directly in every task response — a
// MEMBER assigned to a task needs to see who it's assigned to, but
// can't call GET /organizations/:id/members (OWNER/ADMIN only). Same
// reasoning as Project embedding client { id, name }: enough to work
// with, not the full roster.
const TASK_INCLUDE = {
  assignee: {
    include: { user: { select: { id: true, name: true, email: true } } },
  },
} as const;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly activityService: ActivityService,
  ) {}

  async create(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    dto: CreateTaskDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );

    if (dto.milestoneId)
      await this.assertMilestoneInProject(projectId, dto.milestoneId);
    if (dto.assigneeId)
      await this.assertValidAssignee(organizationId, projectId, dto.assigneeId);

    return this.prisma.task.create({
      data: {
        projectId,
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        assigneeId: dto.assigneeId,
        milestoneId: dto.milestoneId,
      },
      include: TASK_INCLUDE,
    });
  }

  // Any member with project access can list/create/edit tasks — unlike
  // Clients/Projects, tasks ARE the day-to-day work a MEMBER is assigned
  // to a project to do (CONTEXT.md: "Team members do their real work —
  // tasks, files, comments"). The project-access check (OWNER/ADMIN or
  // assigned) is the only gate; there's no additional @Roles() layer on
  // top for tasks the way there is for Clients.
  async findAll(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    filters: TaskFilterDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    return this.prisma.task.findMany({
      where: {
        projectId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.priority ? { priority: filters.priority } : {}),
        ...(filters.assigneeId ? { assigneeId: filters.assigneeId } : {}),
      },
      include: TASK_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(
    organizationId: string,
    projectId: string,
    taskId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    return this.assertInProject(projectId, taskId);
  }

  async update(
    organizationId: string,
    projectId: string,
    taskId: string,
    membershipId: string,
    role: OrgRole,
    dto: UpdateTaskDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    const existing = await this.assertInProject(projectId, taskId);

    if (dto.milestoneId)
      await this.assertMilestoneInProject(projectId, dto.milestoneId);
    if (dto.assigneeId)
      await this.assertValidAssignee(organizationId, projectId, dto.assigneeId);

    const updated = await this.prisma.task.update({
      where: { id: taskId },
      data: {
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        assigneeId: dto.assigneeId,
        milestoneId: dto.milestoneId,
      },
      include: TASK_INCLUDE,
    });

    // Status-change only — a title/description edit isn't
    // activity-worthy. "task.completed" gets its own type since it's
    // named explicitly in both the schema comment and the V5 demo script.
    if (dto.status && dto.status !== existing.status) {
      await this.activityService.record(
        projectId,
        dto.status === 'DONE' ? 'task.completed' : 'task.status_changed',
        'MEMBERSHIP',
        membershipId,
        {
          taskId,
          taskTitle: updated.title,
          fromStatus: existing.status,
          toStatus: updated.status,
        },
      );
    }

    return updated;
  }

  async remove(
    organizationId: string,
    projectId: string,
    taskId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    await this.assertInProject(projectId, taskId);
    await this.prisma.task.delete({ where: { id: taskId } });
    return { deleted: true };
  }

  private async assertInProject(projectId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, projectId },
      include: TASK_INCLUDE,
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  private async assertMilestoneInProject(
    projectId: string,
    milestoneId: string,
  ) {
    const milestone = await this.prisma.milestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!milestone)
      throw new NotFoundException('Milestone not found in this project');
  }

  // TASK-04: the assignee must actually be able to work on this
  // project — either OWNER/ADMIN (implicit access to every project,
  // the same rule that already governs viewing one), or an explicit
  // ProjectAssignment. Checked here, server-side, on every create and
  // update — not just filtered out of a dropdown in the UI. A crafted
  // request naming someone else's membership id must fail the exact
  // same way the UI would have prevented it from ever being sent.
  private async assertValidAssignee(
    organizationId: string,
    projectId: string,
    assigneeMembershipId: string,
  ) {
    const membership = await this.prisma.membership.findFirst({
      where: { id: assigneeMembershipId, organizationId },
    });
    if (!membership) {
      throw new NotFoundException('Assignee not found in this organization');
    }

    if (
      membership.role === OrgRole.OWNER ||
      membership.role === OrgRole.ADMIN
    ) {
      return;
    }

    const assignment = await this.prisma.projectAssignment.findUnique({
      where: {
        membershipId_projectId: {
          membershipId: assigneeMembershipId,
          projectId,
        },
      },
    });
    if (!assignment) {
      throw new BadRequestException(
        'Assignee must be assigned to this project first',
      );
    }
  }
}
