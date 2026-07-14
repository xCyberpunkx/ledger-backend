import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/test-app';

describe('Team invites (ORG-02)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: { id: string; email: string };
  let member: { id: string; email: string };
  let invitee: { id: string; email: string };
  let org: { id: string; slug: string };
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    const stamp = Date.now();
    owner = await prisma.user.create({
      data: {
        clerkUserId: `test-owner-${stamp}`,
        email: `owner-${stamp}@test.ledger.dev`,
        name: 'Owner',
      },
    });
    member = await prisma.user.create({
      data: {
        clerkUserId: `test-member-${stamp}`,
        email: `member-${stamp}@test.ledger.dev`,
        name: 'Member',
      },
    });
    invitee = await prisma.user.create({
      data: {
        clerkUserId: `test-invitee-${stamp}`,
        email: `invitee-${stamp}@test.ledger.dev`,
        name: 'Invitee',
      },
    });

    org = await prisma.organization.create({
      data: { name: 'Invite Test Org', slug: `invite-org-${stamp}` },
    });
    createdOrgIds.push(org.id);

    await prisma.membership.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    await prisma.membership.create({
      data: { userId: member.id, organizationId: org.id, role: 'MEMBER' },
    });
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      await prisma.teamInvite.deleteMany({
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
          id: { in: [owner?.id, member?.id, invitee?.id].filter(Boolean) },
        },
      });
    }
    if (app) await app.close();
  }, 30000);

  it('rejects a MEMBER creating an invite — OWNER/ADMIN only', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/invites`)
      .set('x-test-user-id', member.id)
      .send({ email: invitee.email });

    expect(res.status).toBe(403);
  });

  it('lets an OWNER create an invite', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/invites`)
      .set('x-test-user-id', owner.id)
      .send({ email: invitee.email });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.email).toBe(invitee.email.toLowerCase());
  });

  it('rejects a duplicate pending invite to the same email', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/invites`)
      .set('x-test-user-id', owner.id)
      .send({ email: invitee.email });

    expect(res.status).toBe(409);
  });

  it('rejects accepting with the wrong signed-in email', async () => {
    const invite = await prisma.teamInvite.findUniqueOrThrow({
      where: {
        organizationId_email: {
          organizationId: org.id,
          email: invitee.email.toLowerCase(),
        },
      },
    });

    // `member` is a real signed-in user, just not the invited one — this
    // is the exact AC: accepting requires signing in with THAT email.
    const res = await request(app.getHttpServer())
      .post(`/api/v1/invites/${invite.token}/accept`)
      .set('x-test-user-id', member.id);

    expect(res.status).toBe(403);
  });

  it('accepts with the correct email and creates a real Membership', async () => {
    const invite = await prisma.teamInvite.findUniqueOrThrow({
      where: {
        organizationId_email: {
          organizationId: org.id,
          email: invitee.email.toLowerCase(),
        },
      },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/invites/${invite.token}/accept`)
      .set('x-test-user-id', invitee.id);

    expect(res.status).toBe(201);

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: invitee.id, organizationId: org.id },
      },
    });
    expect(membership?.role).toBe('MEMBER');

    const updatedInvite = await prisma.teamInvite.findUnique({
      where: { id: invite.id },
    });
    expect(updatedInvite?.status).toBe('ACCEPTED');
  });

  it('rejects re-accepting an already-accepted invite', async () => {
    const invite = await prisma.teamInvite.findUniqueOrThrow({
      where: {
        organizationId_email: {
          organizationId: org.id,
          email: invitee.email.toLowerCase(),
        },
      },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/invites/${invite.token}/accept`)
      .set('x-test-user-id', invitee.id);

    expect(res.status).toBe(403);
  });

  it('404s on a token that never existed', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/invites/not-a-real-token/accept')
      .set('x-test-user-id', invitee.id);

    expect(res.status).toBe(404);
  });
});
