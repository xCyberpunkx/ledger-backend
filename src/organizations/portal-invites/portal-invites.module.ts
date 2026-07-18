import { Module } from '@nestjs/common';
import { PortalInviteService } from './portal-invite.service';
import { PortalInviteController } from './portal-invite.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { EmailModule } from '../../email/email.module';
import { UsersModule } from '../../users/users.module';
import { ClerkAuthGuard } from '../../auth/clerk-auth.guard';

// NOTE: rewritten from scratch, not diffed — I don't have your current
// version of this file. Check it against what you actually have before
// overwriting. Only real change vs. what likely already exists: added
// EmailModule to imports. Kept the Gotcha #1 pattern (UsersModule
// imported + ClerkAuthGuard as a local provider) since this module
// guards routes with it.
@Module({
  imports: [PrismaModule, EmailModule, UsersModule],
  controllers: [PortalInviteController],
  providers: [PortalInviteService, ClerkAuthGuard],
})
export class PortalInvitesModule {}
