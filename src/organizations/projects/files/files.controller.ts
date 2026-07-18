import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Membership } from '@prisma/client';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { OrgRoleGuard } from '../../guards/org-role.guard';
import { CurrentMembership } from '../../decorators/current-membership.decorator';
import { FilesService } from './files.service';
import { CreateFileAssetDto } from './dto/create-file-asset.dto';

// No class-level @Roles(), same reasoning as TasksController — files
// are project working material any project-accessible member should be
// able to upload/view, not an admin-gated resource.
@Controller('organizations/:organizationId/projects/:projectId/files')
@UseGuards(ClerkAuthGuard, OrgRoleGuard)
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload-signature')
  getUploadSignature(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.filesService.getUploadSignature(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
  }

  @Post()
  create(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @CurrentMembership() membership: Membership,
    @Body() dto: CreateFileAssetDto,
  ) {
    return this.filesService.create(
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
    return this.filesService.findAll(
      organizationId,
      projectId,
      membership.id,
      membership.role,
    );
  }

  @Delete(':fileId')
  remove(
    @Param('organizationId') organizationId: string,
    @Param('projectId') projectId: string,
    @Param('fileId') fileId: string,
    @CurrentMembership() membership: Membership,
  ) {
    return this.filesService.remove(
      organizationId,
      projectId,
      fileId,
      membership.id,
      membership.role,
    );
  }
}
