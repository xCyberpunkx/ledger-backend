import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/test-app';

describe('Projects (PROJECT-01/02/03, TEST-02)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: { id: string };
  let member: { id: string };
  let otherOrgOwner: { id: string };
  let memberMembershipId: string;
  let org: { id: string };
  let otherOrg: { id: string };
  let client: { id: string };
  let otherOrgClient: { id: string };
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    const stamp = Date.now();
    owner = await prisma.user.create({
      data: {
        clerkUserId: `test-po-${stamp}`,
        email: `po-${stamp}@test.ledger.dev`,
        name: 'Owner',
      },
    });
    member = await prisma.user.create({
      data: {
        clerkUserId: `test-pm-${stamp}`,
        email: `pm-${stamp}@test.ledger.dev`,
        name: 'Member',
      },
    });
    otherOrgOwner = await prisma.user.create({
      data: {
        clerkUserId: `test-poo-${stamp}`,
        email: `poo-${stamp}@test.ledger.dev`,
        name: 'Other Org Owner',
      },
    });

    org = await prisma.organization.create({
      data: { name: 'Project Org', slug: `project-org-${stamp}` },
    });
    otherOrg = await prisma.organization.create({
      data: { name: 'Other Org', slug: `other-org-${stamp}` },
    });
    createdOrgIds.push(org.id, otherOrg.id);

    await prisma.membership.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    const memberMembership = await prisma.membership.create({
      data: { userId: member.id, organizationId: org.id, role: 'MEMBER' },
    });
    memberMembershipId = memberMembership.id;
    // A real membership in otherOrg -- without this, a request from
    // someone with ZERO relationship to otherOrg gets blocked by
    // OrgRoleGuard's 403 before ProjectsService ever runs, which tests
    // the wrong thing (that guard already has its own passing test
    // suite). The actual point here is: does a real member of otherOrg,
    // who legitimately passes OrgRoleGuard, still get correctly denied
    // when reaching for a project that belongs to a DIFFERENT org?
    await prisma.membership.create({
      data: {
        userId: otherOrgOwner.id,
        organizationId: otherOrg.id,
        role: 'OWNER',
      },
    });

    client = await prisma.client.create({
      data: { organizationId: org.id, name: 'Test Client' },
    });
    otherOrgClient = await prisma.client.create({
      data: { organizationId: otherOrg.id, name: 'Other Client' },
    });
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      await prisma.projectAssignment.deleteMany({
        where: { membershipId: memberMembershipId },
      });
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
        where: {
          id: {
            in: [owner?.id, member?.id, otherOrgOwner?.id].filter(Boolean),
          },
        },
      });
    }
    if (app) await app.close();
  }, 30000);

  let projectId: string;

  it('rejects a MEMBER creating a project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', member.id)
      .send({ clientId: client.id, name: 'Homepage rebuild' });

    expect(res.status).toBe(403);
  });

  it('rejects creating a project with a client from a different org', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', owner.id)
      .send({ clientId: otherOrgClient.id, name: 'Cross-tenant attempt' });

    expect(res.status).toBe(404);
  });

  it('lets an OWNER create a project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', owner.id)
      .send({ clientId: client.id, name: 'Homepage rebuild' });

    expect(res.status).toBe(201);
    projectId = res.body.id;
  });

  it('OWNER sees the project in the list', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', owner.id);

    expect(res.status).toBe(200);
    expect(res.body.some((p: { id: string }) => p.id === projectId)).toBe(true);
  });

  it('unassigned MEMBER sees an empty list, not an error', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('TEST-02: unassigned MEMBER gets 404 (not 403) on the specific project', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${projectId}`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(404);
  });

  it('rejects assigning a membership from a different org', async () => {
    const otherOrgOwnerMembership = await prisma.membership.findFirstOrThrow({
      where: { organizationId: otherOrg.id },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${projectId}/assignments`)
      .set('x-test-user-id', owner.id)
      .send({ membershipId: otherOrgOwnerMembership.id });

    expect(res.status).toBe(404);
  });

  it('OWNER assigns the MEMBER to the project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${projectId}/assignments`)
      .set('x-test-user-id', owner.id)
      .send({ membershipId: memberMembershipId });

    expect(res.status).toBe(201);
  });

  it('rejects a duplicate assignment', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${projectId}/assignments`)
      .set('x-test-user-id', owner.id)
      .send({ membershipId: memberMembershipId });

    expect(res.status).toBe(409);
  });

  it('now-assigned MEMBER sees the project in the list', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(200);
    expect(res.body.some((p: { id: string }) => p.id === projectId)).toBe(true);
  });

  it('now-assigned MEMBER can GET the specific project', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${projectId}`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(projectId);
  });

  it('cross-org: an otherOrg member cannot reach a project that belongs to a different org', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${otherOrg.id}/projects/${projectId}`)
      .set('x-test-user-id', otherOrgOwner.id);

    expect(res.status).toBe(404);
  });

  it('OWNER unassigns the MEMBER', async () => {
    const assignments = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${projectId}/assignments`)
      .set('x-test-user-id', owner.id);

    const assignmentId = assignments.body[0].id;

    const res = await request(app.getHttpServer())
      .delete(
        `/api/v1/organizations/${org.id}/projects/${projectId}/assignments/${assignmentId}`,
      )
      .set('x-test-user-id', owner.id);

    expect(res.status).toBe(200);
  });

  it('MEMBER is 404 again after unassignment', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${projectId}`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(404);
  });
});
