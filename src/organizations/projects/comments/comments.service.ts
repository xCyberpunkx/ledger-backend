import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';
import { ActivityService } from '../activity/activity.service';
import { CreateCommentDto } from './dto/create-comment.dto';

// authorClient is included even though nothing populates it yet —
// Client Portal (V7) isn't built, so every comment today is
// Membership-authored. Left in so the shape doesn't need touching
// again once portal auth exists.
const COMMENT_INCLUDE = {
  authorMembership: {
    include: { user: { select: { id: true, name: true } } },
  },
  authorClient: { select: { id: true, name: true } },
} as const;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly activityService: ActivityService,
  ) {}

  // Comments attach to exactly one of Task, FileAsset, or the Project
  // itself — never more than one (schema comment says as much). Which
  // FK ends up set depends on what was passed; providing neither means
  // a direct project-level comment.
  async create(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    dto: CreateCommentDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );

    if (dto.taskId && dto.fileAssetId) {
      throw new BadRequestException(
        'A comment can attach to a task or a file, not both',
      );
    }

    if (dto.taskId) {
      const task = await this.prisma.task.findFirst({
        where: { id: dto.taskId, projectId },
      });
      if (!task) throw new NotFoundException('Task not found in this project');

      const comment = await this.prisma.comment.create({
        data: { taskId: dto.taskId, authorMembershipId: membershipId, body: dto.body },
        include: COMMENT_INCLUDE,
      });
      await this.activityService.record(
        projectId,
        'comment.created',
        'MEMBERSHIP',
        membershipId,
        { commentId: comment.id, targetType: 'task', targetId: dto.taskId },
      );
      return comment;
    }

    if (dto.fileAssetId) {
      const file = await this.prisma.fileAsset.findFirst({
        where: { id: dto.fileAssetId, projectId },
      });
      if (!file) throw new NotFoundException('File not found in this project');

      const comment = await this.prisma.comment.create({
        data: {
          fileAssetId: dto.fileAssetId,
          authorMembershipId: membershipId,
          body: dto.body,
        },
        include: COMMENT_INCLUDE,
      });
      await this.activityService.record(
        projectId,
        'comment.created',
        'MEMBERSHIP',
        membershipId,
        { commentId: comment.id, targetType: 'file', targetId: dto.fileAssetId },
      );
      return comment;
    }

    const comment = await this.prisma.comment.create({
      data: { projectId, authorMembershipId: membershipId, body: dto.body },
      include: COMMENT_INCLUDE,
    });
    await this.activityService.record(
      projectId,
      'comment.created',
      'MEMBERSHIP',
      membershipId,
      { commentId: comment.id, targetType: 'project', targetId: projectId },
    );
    return comment;
  }

  // Exactly one filter is meaningful at a time — pass taskId to get a
  // task's thread, fileAssetId for a file's thread, or neither for the
  // project's own direct comments. Not a general "all comments
  // anywhere in this project" query; that's what V5's ActivityEvent
  // timeline is for.
  async findAll(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    filters: { taskId?: string; fileAssetId?: string },
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );

    if (filters.taskId) {
      const task = await this.prisma.task.findFirst({
        where: { id: filters.taskId, projectId },
      });
      if (!task) throw new NotFoundException('Task not found in this project');
      return this.prisma.comment.findMany({
        where: { taskId: filters.taskId },
        include: COMMENT_INCLUDE,
        orderBy: { createdAt: 'asc' },
      });
    }

    if (filters.fileAssetId) {
      const file = await this.prisma.fileAsset.findFirst({
        where: { id: filters.fileAssetId, projectId },
      });
      if (!file) throw new NotFoundException('File not found in this project');
      return this.prisma.comment.findMany({
        where: { fileAssetId: filters.fileAssetId },
        include: COMMENT_INCLUDE,
        orderBy: { createdAt: 'asc' },
      });
    }

    return this.prisma.comment.findMany({
      where: { projectId, taskId: null, fileAssetId: null },
      include: COMMENT_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  // Author-or-admin — same override shape as Files.
  async remove(
    organizationId: string,
    projectId: string,
    commentId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    const comment = await this.assertInProject(projectId, commentId);

    const isAdmin = role === OrgRole.OWNER || role === OrgRole.ADMIN;
    const isAuthor = comment.authorMembershipId === membershipId;
    if (!isAdmin && !isAuthor) {
      throw new ForbiddenException(
        'Only the author or an admin can delete this comment',
      );
    }

    await this.prisma.comment.delete({ where: { id: commentId } });
    return { deleted: true };
  }

  // A comment's own projectId column is only set for direct
  // project-level comments — for task/file comments it's null, so
  // "does this comment belong to this project" has to be proven
  // through whichever parent it's actually attached to.
  private async assertInProject(projectId: string, commentId: string) {
    const comment = await this.prisma.comment.findFirst({
      where: {
        id: commentId,
        OR: [{ projectId }, { task: { projectId } }, { fileAsset: { projectId } }],
      },
      include: COMMENT_INCLUDE,
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return comment;
  }
}
