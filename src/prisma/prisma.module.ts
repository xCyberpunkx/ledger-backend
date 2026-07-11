import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

// @Global() means any module can inject PrismaService without importing
// PrismaModule explicitly. Trade-off: convenient, but it's an exception —
// don't reach for @Global() for anything else without a real reason.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
