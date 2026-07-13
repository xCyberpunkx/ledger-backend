import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Membership } from '@prisma/client';

// Pairs with OrgRoleGuard the same way @CurrentUser() pairs with
// ClerkAuthGuard — only valid on routes actually protected by OrgRoleGuard,
// since that's what populates request.membership.
export const CurrentMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Membership => {
    const request = ctx.switchToHttp().getRequest();
    return request.membership;
  },
);
