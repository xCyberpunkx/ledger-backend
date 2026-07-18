import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { EmailModule } from './email/email.module';
import { ClientsModule } from './organizations/clients/clients.module';
import { ProjectsModule } from './organizations/projects/projects.module';
import { FilesModule } from './organizations/projects/files/files.module';
import { CommentsModule } from './organizations/projects/comments/comments.module';
import { PortalInvitesModule } from './organizations/portal-invites/portal-invites.module';
import { PortalModule } from './organizations/portal/portal.module';

// TasksController/MilestonesController are registered inside
// ProjectsModule directly (see projects.module.ts) — there is no
// separate TasksModule/MilestonesModule, and there shouldn't be one.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    WebhooksModule,
    EmailModule,
    OrganizationsModule,
    ClientsModule,
    ProjectsModule,
    FilesModule,
    CommentsModule,
    PortalInvitesModule,
    PortalModule,
  ],
})
export class AppModule {}
