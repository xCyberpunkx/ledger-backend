import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { ClerkAuthGuard } from '../auth/clerk-auth.guard';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { OrgRoleGuard } from './guards/org-role.guard';

// @UseGuards(ClerkAuthGuard) references the class directly, not through
// constructor injection — Nest resolves that through a different path
// than normal DI, one that does NOT reliably reuse AuthModule's @Global()
// singleton the way constructor-injected providers (like PrismaService)
// do. Rather than fight that, this module gets its own direct access to
// everything ClerkAuthGuard's constructor needs: UsersModule imported
// here, ClerkAuthGuard registered as a provider here. Nest builds a
// second instance scoped to this module — harmless, since the guard is
// stateless — instead of trying (and failing) to find one elsewhere.
//
// IMPORTANT for V2+: any new module using @UseGuards(ClerkAuthGuard)
// needs this same pattern — imports: [UsersModule], providers include
// ClerkAuthGuard — not just `imports: [AuthModule]`. Global modules
// don't save you here.
@Module({
  imports: [UsersModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsService, OrgRoleGuard, ClerkAuthGuard],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}