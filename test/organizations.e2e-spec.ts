import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/test-app';

describe('Organizations — tenant isolation (TEST-01, ORG-01, ORG-03)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userA: { id: string };
  let userB: { id: string };
  let orgA: { id: string };
  let orgB: { id: string };
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    const stamp = Date.now();
    userA = await prisma.user.create({
      data: {
        clerkUserId: `test-clerk-a-${stamp}`,
        email: `a-${stamp}@test.ledger.dev`,
        name: 'User A',
      },
    });
    userB = await prisma.user.create({
      data: {
        clerkUserId: `test-clerk-b-${stamp}`,
        email: `b-${stamp}@test.ledger.dev`,
        name: 'User B',
      },
    });

    orgA = await prisma.organization.create({
      data: { name: 'Org A', slug: `org-a-${stamp}` },
    });
    orgB = await prisma.organization.create({
      data: { name: 'Org B', slug: `org-b-${stamp}` },
    });
    createdOrgIds.push(orgA.id, orgB.id);

    await prisma.membership.create({
      data: { userId: userA.id, organizationId: orgA.id, role: 'ADMIN' },
    });
    await prisma.membership.create({
      data: { userId: userB.id, organizationId: orgB.id, role: 'OWNER' },
    });
  }, 30000); // Nest module compilation + first DB connection routinely exceeds
  // Jest's 5s default hook timeout — this isn't a hang, it's a
  // cold start. If this still times out at 30s, that IS a real
  // connectivity problem, not just slowness.

  afterAll(async () => {
    // beforeAll can fail before `prisma`/`app` are assigned — without this
    // guard, a failure up there produces a second, more confusing crash
    // down here instead of just reporting the original failure.
    if (prisma) {
      await prisma.membership.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [userA?.id, userB?.id].filter(Boolean) } },
      });
    }
    if (app) await app.close();
  }, 30000);

  // The exact scenario from BACKLOG.md TEST-01: a member of one org must
  // not be able to read another org's membership list, and the failure
  // has to be a 403, not a 200 with an empty array — an empty array
  // still confirms the endpoint exists and the ID is real.
  it('denies an Org A ADMIN reading Org B membership list — 403, not an empty array', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgB.id}/members`)
      .set('x-test-user-id', userA.id);

    expect(res.status).toBe(403);
    expect(Array.isArray(res.body)).toBe(false);
  });

  it('lets an Org A ADMIN read Org A membership list', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgA.id}/members`)
      .set('x-test-user-id', userA.id);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
  });

  it('rejects a request with no user context at all', async () => {
    const res = await request(app.getHttpServer()).get(
      `/api/v1/organizations/${orgA.id}/members`,
    );
    expect(res.status).toBe(403);
  });

  it('creates an organization with the creator as OWNER', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('x-test-user-id', userA.id)
      .send({ name: `Freshly Created Studio ${Date.now()}` });

    expect(res.status).toBe(201);
    createdOrgIds.push(res.body.id);

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: userA.id,
          organizationId: res.body.id,
        },
      },
    });
    expect(membership?.role).toBe('OWNER');
  });

  it('rejects an organization name that fails validation', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('x-test-user-id', userA.id)
      .send({ name: 'x' }); // below the 2-char minimum

    expect(res.status).toBe(400);
  });
});
