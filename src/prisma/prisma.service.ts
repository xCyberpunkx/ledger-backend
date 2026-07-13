import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// This is the ONE place PrismaClient gets instantiated. Every other
// service injects PrismaService via constructor DI instead of importing
// PrismaClient directly — that's what makes it mockable in unit tests
// and keeps a single connection pool for the whole app.
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
