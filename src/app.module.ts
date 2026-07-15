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
    // V3 adds: TasksModule, MilestonesModule
    // V4 adds: FilesModule, CommentsModule
    // V5 adds: ActivityModule, NotificationsModule (reuses EmailModule)
    // V6 adds: DashboardModule, SearchModule
    // V7 adds: PortalModule
  ],
})
export class AppModule {}
