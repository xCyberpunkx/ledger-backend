import { Module } from '@nestjs/common';
import { UsersModule } from '../../../users/users.module';
import { ProjectsModule } from '../projects.module';
import { ClerkAuthGuard } from '../../../auth/clerk-auth.guard';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { CloudinaryService } from './cloudinary.service';

// Mirrors the exact pattern from the AuthModule/UsersModule gotcha:
// importing UsersModule + registering ClerkAuthGuard as a local
// provider here, not relying on it resolving through some other
// module's export chain. ProjectsModule is imported so ProjectsService
// (assertAccess) is available for injection into FilesService — same
// as TasksModule/MilestonesModule presumably already do. If
// ProjectsModule doesn't currently export ProjectsService, that's a
// one-line fix there, not here.
@Module({
  imports: [UsersModule, ProjectsModule],
  controllers: [FilesController],
  providers: [FilesService, CloudinaryService, ClerkAuthGuard],
})
export class FilesModule {}
