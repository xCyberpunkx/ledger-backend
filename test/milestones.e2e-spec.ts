import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/test-app';

describe('Milestones (MILESTONE-01)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: { id: string };
  let member: { id: string };
  let org: { id: string };
  let client: { id: string };
  let project: { id: string };
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    const stamp = Date.now();
    owner = await prisma.user.create({
      data: {
        clerkUserId: `test-mo-${stamp}`,
        email: `mo-${stamp}@test.ledger.dev`,
        name: 'Owner',
      },
    });
    member = await prisma.user.create({
      data: {
        clerkUserId: `test-mm-${stamp}`,
        email: `mm-${stamp}@test.ledger.dev`,
        name: 'Member',
      },
    });

    org = await prisma.organization.create({
      data: { name: 'Milestone Org', slug: `milestone-org-${stamp}` },
    });
    createdOrgIds.push(org.id);

    await prisma.membership.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    await prisma.membership.create({
      data: { userId: member.id, organizationId: org.id, role: 'MEMBER' },
    });

    client = await prisma.client.create({
      data: { organizationId: org.id, name: 'Milestone Client' },
    });
    project = await prisma.project.create({
      data: {
        organizationId: org.id,
        clientId: client.id,
        name: 'Milestone Project',
      },
    });
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      await prisma.milestone.deleteMany({ where: { projectId: project.id } });
      await prisma.project.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.client.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.membership.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [owner?.id, member?.id].filter(Boolean) } },
      });
    }
    if (app) await app.close();
  }, 30000);

  let milestoneId: string;

  it('rejects a MEMBER creating a milestone', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/milestones`)
      .set('x-test-user-id', member.id)
      .send({ title: 'Phase 1' });

    expect(res.status).toBe(403);
  });

  it('lets an OWNER create a milestone', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/milestones`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Phase 1', dueDate: '2026-12-01' });

    expect(res.status).toBe(201);
    milestoneId = res.body.id;
  });

  it('an unassigned MEMBER cannot even list milestones (404 on the project itself)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${project.id}/milestones`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(404);
  });

  it('OWNER can list milestones', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${project.id}/milestones`)
      .set('x-test-user-id', owner.id);

    expect(res.status).toBe(200);
    expect(res.body.some((m: { id: string }) => m.id === milestoneId)).toBe(
      true,
    );
  });

  it('OWNER can update a milestone', async () => {
    const res = await request(app.getHttpServer())
      .patch(
        `/api/v1/organizations/${org.id}/projects/${project.id}/milestones/${milestoneId}`,
      )
      .set('x-test-user-id', owner.id)
      .send({ title: 'Phase 1 (renamed)' });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Phase 1 (renamed)');
  });

  it('OWNER can delete a milestone', async () => {
    const res = await request(app.getHttpServer())
      .delete(
        `/api/v1/organizations/${org.id}/projects/${project.id}/milestones/${milestoneId}`,
      )
      .set('x-test-user-id', owner.id);

    expect(res.status).toBe(200);
  });
});
