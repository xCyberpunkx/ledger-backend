import { SetMetadata } from '@nestjs/common';
import { OrgRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

// @Roles(OrgRole.OWNER, OrgRole.ADMIN) on a route handler — OrgRoleGuard
// reads this back via Reflector to decide who's allowed through. No
// argument means "any role is fine, just prove you're a member."
export const Roles = (...roles: OrgRole[]) => SetMetadata(ROLES_KEY, roles);
