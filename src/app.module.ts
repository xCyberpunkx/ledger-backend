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
import { TasksModule } from './organizations/projects/tasks/tasks.module';
import { MilestonesModule } from './organizations/projects/milestones/milestones.module';
import { FilesModule } from './organizations/projects/files/files.module';
import { CommentsModule } from './organizations/projects/comments/comments.module';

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
    TasksModule,
    MilestonesModule,
    FilesModule,
    CommentsModule,
  ],
})
export class AppModule {}
