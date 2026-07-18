import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ProjectsService } from '../projects.service';
import { CloudinaryService } from './cloudinary.service';
import { ActivityService } from '../activity/activity.service';
import { CreateFileAssetDto } from './dto/create-file-asset.dto';

// Same reasoning as TASK_INCLUDE: a MEMBER can't call the OWNER/ADMIN-only
// members endpoint, so the uploader's name is embedded directly.
const FILE_INCLUDE = {
  uploaderMembership: {
    include: { user: { select: { id: true, name: true } } },
  },
} as const;

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
    private readonly cloudinary: CloudinaryService,
    private readonly activityService: ActivityService,
  ) {}

  // Files are project working material, same bucket as Tasks — any
  // project-accessible member can upload, not an OWNER/ADMIN-only
  // resource like Clients. The folder path IS the enforcement: it gets
  // signed into the Cloudinary signature, so this signature is only
  // ever valid for uploading into this exact project's folder.
  async getUploadSignature(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    const folder = this.folderFor(organizationId, projectId);
    return this.cloudinary.signUpload(folder);
  }

  // Runs after the browser's direct upload to Cloudinary completes.
  // The public_id prefix check is the real gate here — without it, a
  // member could take a signature for THIS project's folder, and then
  // separately register a FileAsset row pointing at a public_id that
  // was never actually uploaded into it (e.g. one from a different
  // project they also have access to). Cheap check, closes a real gap.
  async create(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
    dto: CreateFileAssetDto,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );

    const expectedPrefix = `${this.folderFor(organizationId, projectId)}/`;
    if (!dto.cloudinaryPublicId.startsWith(expectedPrefix)) {
      throw new ForbiddenException(
        'This upload was not signed for this project',
      );
    }

    const file = await this.prisma.fileAsset.create({
      data: {
        projectId,
        uploaderMembershipId: membershipId,
        cloudinaryPublicId: dto.cloudinaryPublicId,
        url: dto.url,
        originalName: dto.originalName,
        mimeType: dto.mimeType,
        sizeBytes: dto.sizeBytes,
      },
      include: FILE_INCLUDE,
    });

    await this.activityService.record(
      projectId,
      'file.uploaded',
      'MEMBERSHIP',
      membershipId,
      { fileId: file.id, originalName: file.originalName },
    );

    return file;
  }

  async findAll(
    organizationId: string,
    projectId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    return this.prisma.fileAsset.findMany({
      where: { projectId },
      include: FILE_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  // Uploader-or-admin, same shape as everywhere else an admin override
  // exists in this codebase. Stated assumption, not in any ticket —
  // tighten to uploader-only if you want files to be immutable once
  // someone else's, but this matches how delete permission works
  // everywhere else here.
  async remove(
    organizationId: string,
    projectId: string,
    fileId: string,
    membershipId: string,
    role: OrgRole,
  ) {
    await this.projectsService.assertAccess(
      organizationId,
      projectId,
      membershipId,
      role,
    );
    const file = await this.assertInProject(projectId, fileId);

    const isAdmin = role === OrgRole.OWNER || role === OrgRole.ADMIN;
    const isUploader = file.uploaderMembershipId === membershipId;
    if (!isAdmin && !isUploader) {
      throw new ForbiddenException(
        'Only the uploader or an admin can delete this file',
      );
    }

    // Known gap: FileAsset doesn't persist Cloudinary's resource_type,
    // so it's inferred from mimeType here rather than stored at upload
    // time. Right for images/PDFs/docs (the common case); worth adding
    // a real column if non-image/raw types (video) start showing up.
    const resourceType = file.mimeType.startsWith('image/') ? 'image' : 'raw';
    await this.cloudinary.destroy(file.cloudinaryPublicId, resourceType);

    await this.prisma.fileAsset.delete({ where: { id: fileId } });
    return { deleted: true };
  }

  private async assertInProject(projectId: string, fileId: string) {
    const file = await this.prisma.fileAsset.findFirst({
      where: { id: fileId, projectId },
      include: FILE_INCLUDE,
    });
    if (!file) throw new NotFoundException('File not found');
    return file;
  }

  private folderFor(organizationId: string, projectId: string) {
    return `org_${organizationId}/project_${projectId}`;
  }
}
