import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';

@Controller('organizations/:organizationId/projects/:projectId/comments')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  create(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentsService.create(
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
    @Query('taskId') taskId?: string,
    @Query('fileAssetId') fileAssetId?: string,
  ) {
    return this.commentsService.findAll(
      organizationId,
      projectId,
      membership.id,
      membership.role,
      { taskId, fileAssetId },
    );
  }

  @Delete(':commentId')
  remove(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('commentId') commentId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.commentsService.remove(
      organizationId,
      projectId,
      commentId,
      membership.id,
      membership.role,
    );
  }
}
