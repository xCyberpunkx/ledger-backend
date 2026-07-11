import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { WebhooksModule } from './webhooks/webhooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    WebhooksModule,
    // V1 adds: OrganizationsModule (Clerk covers identity; org/role modeling is still ours)
    // V2 adds: ClientsModule, ProjectsModule
    // V3 adds: TasksModule, MilestonesModule
    // V4 adds: FilesModule, CommentsModule
    // V5 adds: ActivityModule, NotificationsModule
    // V6 adds: DashboardModule, SearchModule
    // V7 adds: PortalModule
  ],
})
export class AppModule {}
