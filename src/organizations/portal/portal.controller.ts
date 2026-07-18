import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { PortalService } from './portal.service';

// request.user is the local User mirror ClerkAuthGuard resolves/self-
// heals (per CONTEXT.md's identity section) — typed narrowly here
// rather than guessing at a @CurrentUser() decorator I haven't seen
// in this codebase. If one already exists elsewhere, swap this for it.
interface RequestWithUser extends Request {
  user: { id: string; email: string };
}

// Top-level /portal, not nested under /organizations/:id — a Client
// has no Membership, so there's no organizationId to scope through in
// the first place. ClerkAuthGuard alone establishes request.user;
// PortalService does all the client-specific scoping that OrgRoleGuard
// would otherwise have done for a team member.
@Controller('portal')
@UseGuards(ClerkAuthGuard)
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  @Post('invites/:token/accept')
  accept(@Param('token') token: string, @Req() req: RequestWithUser) {
    return this.portalService.acceptInvite(token, req.user.id, req.user.email);
  }

  @Get('projects')
  getProjects(@Req() req: RequestWithUser) {
    return this.portalService.getAccessibleProjects(req.user.id);
  }

  @Get('projects/:projectId')
  getProject(
    @Param('projectId') projectId: string,
    @Req() req: RequestWithUser,
  ) {
    return this.portalService.assertProjectAccess(req.user.id, projectId);
  }
}
