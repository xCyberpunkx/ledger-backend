import { Test } from '@nestjs/testing';
import {
  ValidationPipe,
  ExecutionContext,
  INestApplication,
  Injectable,
} from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ClerkAuthGuard } from '../../src/auth/clerk-auth.guard';

// e2e tests authenticate via a plain `x-test-user-id` header instead of a
// real Clerk JWT -- swapping out ClerkAuthGuard keeps these tests fast and
// independent of Clerk's network. Every guard *downstream* of it
// (OrgRoleGuard, and anything V2+ adds) still runs for real -- we're not
// testing Clerk's token verification here, ClerkAuthGuard's own unit
// tests are the place for that. We're testing tenant isolation, which
// lives entirely in our own guards and Prisma queries.
//
// Fetches the REAL User row rather than stubbing `{ id: userId }` -- any
// test exercising logic that reads more than the id (e.g. invite
// acceptance checking currentUser.email) needs request.user to look
// like what ClerkAuthGuard actually attaches, not a partial fake.
@Injectable()
class TestAuthGuard {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.headers['x-test-user-id'];
    if (!userId) return false;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return false;
    request.user = user;
    return true;
  }
}

export async function createTestApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideGuard(ClerkAuthGuard)
    .useClass(TestAuthGuard)
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  const prisma = app.get(PrismaService);
  return { app, prisma };
}
