import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByClerkId(clerkUserId: string) {
    return this.prisma.user.findUnique({ where: { clerkUserId } });
  }

  // Upsert instead of create: the Clerk webhook is the primary path for
  // creating this row, but webhooks can be delayed, retried, or (in local
  // dev without a public URL) never arrive at all. This makes the first
  // authenticated request self-healing instead of a hard failure.
  upsertFromClerk(params: {
    clerkUserId: string;
    email: string;
    name: string;
  }) {
    return this.prisma.user.upsert({
      where: { clerkUserId: params.clerkUserId },
      update: { email: params.email, name: params.name },
      create: params,
    });
  }
}
