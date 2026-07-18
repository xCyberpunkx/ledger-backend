import { Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';

@Injectable()
export class MilestonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  async create(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    dto: CreateMilestoneDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    return this.prisma.milestone.create({
      data: {
        projectId,
        title: dto.title,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      },
    });
  }

  async findAll(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    // Anyone with project access can LIST milestones — a MEMBER needs
    // to see which milestone a task belongs to. Creating/editing the
    // project's structure is the OWNER/ADMIN-only part, gated at the
    // controller with @Roles(), not here.
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    return this.prisma.milestone.findMany({
      where: { projectId },
      orderBy: { dueDate: 'asc' },
    });
  }

  async update(
    organizationId: string,
    projectId: string,
    milestoneId: string,
    membershipId: string,
    role: OrgRole,
    dto: UpdateMilestoneDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    await this.assertInProject(projectId, milestoneId);
    return this.prisma.milestone.update({
      where: { id: milestoneId },
      data: {
        title: dto.title,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
      },
    });
  }

  async remove(
    organizationId: string,
    projectId: string,
    milestoneId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    await this.assertInProject(projectId, milestoneId);
    await this.prisma.milestone.delete({ where: { id: milestoneId } });
    return { deleted: true };
  }

  private async assertInProject(projectId: string, milestoneId: string) {
    const milestone = await this.prisma.milestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');
    return milestone;
  }
}
