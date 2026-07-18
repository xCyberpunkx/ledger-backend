import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateProjectDto) {
    // The client must belong to THIS org — otherwise an OWNER could
    // point a new project at another organization's client record,
    // which would be a real cross-tenant leak, not just a validation
    // nicety. Same 404 either way: doesn't exist, or exists somewhere
    // you can't see — no distinction given away.
    const client = await this.prisma.client.findFirst({
      where: { id: dto.clientId, organizationId },
    });
    if (!client) throw new NotFoundException('Client not found');

    return this.prisma.project.create({
      data: {
        organizationId,
        clientId: dto.clientId,
        name: dto.name,
        description: dto.description,
      },
    });
  }

  // PROJECT-03's actual rule: OWNER/ADMIN see every project in the org;
  // MEMBER sees only what they're assigned to. Same route for everyone —
  // the result differs, not the endpoint. No special-casing at the
  // controller/guard level; the guard only proves org membership, this
  // is what decides how much of it you see.
  //
  // Includes client { id, name } — not the full Client record, just
  // enough for a MEMBER to see which client their assigned project is
  // for, without needing OWNER/ADMIN-only access to /clients. Knowing
  // "this project is for Acme Co" is core to doing the work; the rest
  // of Acme's contact record (email, other projects) isn't.
  findAll(organizationId: string, membershipId: string, role: OrgRole) {
    return this.prisma.project.findMany({
      where: this.visibleProjectsWhere(organizationId, membershipId, role),
      include: { client: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Same OWNER/ADMIN-sees-all / MEMBER-sees-assigned rule as findAll,
  // extracted so SearchService can scope its project/task queries to
  // this exact set of project ids without a second, hand-rolled copy
  // of the visibility logic that could quietly drift from PROJECT-03.
  private visibleProjectsWhere(
    organizationId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    if (role === OrgRole.OWNER || role === OrgRole.ADMIN) {
      return { organizationId };
    }
    return { organizationId, assignments: { some: { membershipId } } };
  }

  async getVisibleProjectIds(
    organizationId: string,
    membershipId: string,
    role: OrgRole,
  ): Promise<string[]> {
    const projects = await this.prisma.project.findMany({
      where: this.visibleProjectsWhere(organizationId, membershipId, role),
      select: { id: true },
    });
    return projects.map((p) => p.id);
  }

  async findOne(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    return this.assertAccess(organizationId, projectId, membershipId, role);
  }

  // Public and reused by MilestonesService/TasksService — "can this
  // membership touch this project at all" is exactly the same question
  // whether you're viewing the project itself, its milestones, or its
  // tasks. One implementation, not three copies that could drift apart.
  async assertAccess(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!project) throw new NotFoundException('Project not found');

    if (role === OrgRole.OWNER || role === OrgRole.ADMIN) return project;

    // TEST-02's exact AC: an unassigned MEMBER gets the same 404 as a
    // project that doesn't exist at all — not 403. Different reasoning
    // than OrgRoleGuard's cross-org 403: this member genuinely IS in
    // this org (that much isn't secret), only whether THIS project is
    // something they're allowed to see is in question, and "no" should
    // look identical to "there's nothing here."
    const assignment = await this.prisma.projectAssignment.findUnique({
      where: { membershipId_projectId: { membershipId, projectId } },
    });
    if (!assignment) throw new NotFoundException('Project not found');

    return project;
  }

  async update(
    organizationId: string,
    projectId: string,
    dto: UpdateProjectDto,
  ) {
    await this.assertInOrg(organizationId, projectId);
    return this.prisma.project.update({ where: { id: projectId }, data: dto });
  }

  async remove(organizationId: string, projectId: string) {
    await this.assertInOrg(organizationId, projectId);
    await this.prisma.project.delete({ where: { id: projectId } });
    return { deleted: true };
  }

  // --- Assignments (PROJECT-02) ---

  async assign(
    organizationId: string,
    projectId: string,
    dto: CreateAssignmentDto,
  ) {
    await this.assertInOrg(organizationId, projectId);

    // The membership being assigned must belong to THIS org too —
    // otherwise you could assign someone else's org membership to your
    // project. The schema's foreign keys alone don't stop this
    // (ProjectAssignment only requires membershipId to exist SOMEWHERE,
    // not that it matches this project's org) — this check is the actual
    // enforcement.
    const membership = await this.prisma.membership.findFirst({
      where: { id: dto.membershipId, organizationId },
    });
    if (!membership) {
      throw new NotFoundException('Membership not found in this organization');
    }

    const existing = await this.prisma.projectAssignment.findUnique({
      where: {
        membershipId_projectId: { membershipId: dto.membershipId, projectId },
      },
    });
    if (existing)
      throw new ConflictException('Already assigned to this project');

    return this.prisma.projectAssignment.create({
      data: { membershipId: dto.membershipId, projectId },
    });
  }

  async listAssignments(organizationId: string, projectId: string) {
    await this.assertInOrg(organizationId, projectId);
    return this.prisma.projectAssignment.findMany({
      where: { projectId },
      include: {
        membership: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });
  }

  async unassign(
    organizationId: string,
    projectId: string,
    assignmentId: string,
  ) {
    await this.assertInOrg(organizationId, projectId);
    const assignment = await this.prisma.projectAssignment.findFirst({
      where: { id: assignmentId, projectId },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    await this.prisma.projectAssignment.delete({ where: { id: assignmentId } });
    return { deleted: true };
  }

  // Scoped to exactly who's valid as a task assignee on THIS project —
  // OWNER/ADMIN (implicit access) plus anyone with a ProjectAssignment
  // here. Deliberately NOT the same as GET /organizations/:id/members
  // (org-wide, OWNER/ADMIN only) — a MEMBER creating a task on their own
  // assigned project needs to see who they can assign it to, and they
  // can't call that endpoint. This one only reveals people relevant to
  // THIS project, not the org's full roster.
  async getAssignableMembers(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.assertAccess(organizationId, projectId, membershipId, role);

    const admins = await this.prisma.membership.findMany({
      where: { organizationId, role: { in: [OrgRole.OWNER, OrgRole.ADMIN] } },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    const assigned = await this.prisma.membership.findMany({
      where: { organizationId, projectAssignments: { some: { projectId } } },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    const byId = new Map([...admins, ...assigned].map((m) => [m.id, m]));
    return Array.from(byId.values());
  }

  private async assertInOrg(organizationId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }
}
