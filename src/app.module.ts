import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    // V1 adds: AuthModule, OrganizationsModule
    // V2 adds: ClientsModule, ProjectsModule
    // V3 adds: TasksModule, MilestonesModule
    // V4 adds: FilesModule, CommentsModule
    // V5 adds: ActivityModule, NotificationsModule
    // V6 adds: DashboardModule, SearchModule
    // V7 adds: PortalModule
  ],
})
export class AppModule {}
