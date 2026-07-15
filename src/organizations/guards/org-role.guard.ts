import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLES_KEY } from '../decorators/roles.decorator';

// Clerk's JWT proves *who* you are. It says nothing about what you're
// allowed to do inside a specific organization — that's a fact about our
// own data (Membership), not Clerk's. This guard runs after
// ClerkAuthGuard (request.user is already attached) and checks the
// Membership row for the org named in the route, every request. No
// caching the role on the JWT, no trusting a role passed in the body.
@Injectable()
export class OrgRoleGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const organizationId: string | undefined = request.params?.organizationId;

    if (!organizationId) {
      // Guard is misapplied to a route with no :organizationId param —
      // a bug in the controller, not a permissions question.
      throw new ForbiddenException('No organization context on this route');
    }

    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: request.user.id,
          organizationId,
        },
      },
    });

    // 403, never 404 or an empty result, and the same 403 whether the org
    // doesn't exist or you're just not in it — either way you learn
    // nothing about what's on the other side of that boundary.
    // (TEST-01: Org 1 ADMIN hitting Org 2's data gets 403, not [].)
    if (!membership) {
      throw new ForbiddenException('Not a member of this organization');
    }

    // getAllAndOverride checks the handler (method) first, then falls
    // back to the class — @Roles() applied either place now works.
    // Method-level-only lookup (context.getHandler() alone) is why
    // TeamInvitesController's class-level @Roles() was silently never
    // read: getHandler() only sees metadata set on that specific route
    // method, never metadata set on the controller class itself.
    const requiredRoles = this.reflector.getAllAndOverride<OrgRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles?.length && !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient role for this action');
    }

    // Downstream handlers get the membership for free — no second query
    // to re-derive the role they just proved they have.
    request.membership = membership;
    return true;
  }
}
