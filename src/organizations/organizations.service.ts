import { Injectable } from '@nestjs/common';
import { OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  // Creator becomes OWNER — org + membership created in one transaction
  // so we never end up with an org that has no owner if the second write
  // failed.
  async create(userId: string, name: string) {
    const slug = await this.generateUniqueSlug(name);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const organization = await tx.organization.create({
        data: { name, slug },
      });
      await tx.membership.create({
        data: { userId, organizationId: organization.id, role: OrgRole.OWNER },
      });
      return organization;
    });
  }

  // Orgs the current user belongs to, with their role for each — the
  // frontend dashboard reads memberships[0].role to show it without a
  // second request.
  findAllForUser(userId: string) {
    return this.prisma.organization.findMany({
      where: { memberships: { some: { userId } } },
      include: { memberships: { where: { userId }, select: { role: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  findOne(organizationId: string) {
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
  }

  // Guarded by OrgRoleGuard at the controller — by the time this runs,
  // membership in this exact org is already proven.
  findMembers(organizationId: string) {
    return this.prisma.membership.findMany({
      where: { organizationId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const base =
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'org';

    let slug = base;
    let suffix = 1;
    // @unique on Organization.slug means a naive create() would throw
    // P2002 on collision — checking first keeps the common case a single
    // query instead of a create-catch-retry loop.
    while (await this.prisma.organization.findUnique({ where: { slug } })) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    return slug;
  }
}
