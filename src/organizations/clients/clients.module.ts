import { Module } from '@nestjs/common';
import { UsersModule } from '../../users/users.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';

// Same DI pattern proven working for OrganizationsModule this session:
// imports UsersModule + registers ClerkAuthGuard locally, rather than
// trusting cross-module guard resolution. OrgRoleGuard needs no special
// handling here — its own dependencies (Reflector, PrismaService) are
// both unconditionally globally resolvable already.
@Module({
  imports: [UsersModule],
  controllers: [ClientsController],
  providers: [ClientsService, ClerkAuthGuard],
  exports: [ClientsService],
})
export class ClientsModule {}
