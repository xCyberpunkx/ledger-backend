import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/test-app';

describe('Tasks (TASK-01/04)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: { id: string };
  let ownerMembershipId: string;
  let assignedMember: { id: string };
  let assignedMembershipId: string;
  let unassignedMember: { id: string };
  let org: { id: string };
  let client: { id: string };
  let project: { id: string };
  let milestone: { id: string };
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    const stamp = Date.now();
    owner = await prisma.user.create({
      data: {
        clerkUserId: `test-to-${stamp}`,
        email: `to-${stamp}@test.ledger.dev`,
        name: 'Owner',
      },
    });
    assignedMember = await prisma.user.create({
      data: {
        clerkUserId: `test-tam-${stamp}`,
        email: `tam-${stamp}@test.ledger.dev`,
        name: 'Assigned Member',
      },
    });
    unassignedMember = await prisma.user.create({
      data: {
        clerkUserId: `test-tum-${stamp}`,
        email: `tum-${stamp}@test.ledger.dev`,
        name: 'Unassigned Member',
      },
    });

    org = await prisma.organization.create({
      data: { name: 'Task Org', slug: `task-org-${stamp}` },
    });
    createdOrgIds.push(org.id);

    const ownerMembership = await prisma.membership.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    ownerMembershipId = ownerMembership.id;

    const assignedMembership = await prisma.membership.create({
      data: {
        userId: assignedMember.id,
        organizationId: org.id,
        role: 'MEMBER',
      },
    });
    assignedMembershipId = assignedMembership.id;

    await prisma.membership.create({
      data: {
        userId: unassignedMember.id,
        organizationId: org.id,
        role: 'MEMBER',
      },
    });

    client = await prisma.client.create({
      data: { organizationId: org.id, name: 'Task Client' },
    });
    project = await prisma.project.create({
      data: {
        organizationId: org.id,
        clientId: client.id,
        name: 'Task Project',
      },
    });
    milestone = await prisma.milestone.create({
      data: { projectId: project.id, title: 'M1' },
    });

    await prisma.projectAssignment.create({
      data: { membershipId: assignedMembershipId, projectId: project.id },
    });
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      await prisma.task.deleteMany({ where: { projectId: project.id } });
      await prisma.milestone.deleteMany({ where: { projectId: project.id } });
      await prisma.projectAssignment.deleteMany({
        where: { projectId: project.id },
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
            in: [owner?.id, assignedMember?.id, unassignedMember?.id].filter(
              Boolean,
            ),
          },
        },
      });
    }
    if (app) await app.close();
  }, 30000);

  it('rejects an unassigned MEMBER creating a task (404, same as milestones/projects)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', unassignedMember.id)
      .send({ title: 'Should not be created' });

    expect(res.status).toBe(404);
  });

  it('lets an assigned MEMBER create a task — tasks are their actual work, not admin-only', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', assignedMember.id)
      .send({ title: 'Draft homepage copy' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('TODO');
    expect(res.body.priority).toBe('MEDIUM');
  });

  it('TASK-04: rejects assigning a task to a MEMBER not assigned to this project', async () => {
    const unassignedMembership = await prisma.membership.findFirstOrThrow({
      where: { userId: unassignedMember.id },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({
        title: 'Bad assignment attempt',
        assigneeId: unassignedMembership.id,
      });

    expect(res.status).toBe(400);
  });

  it('TASK-04: allows assigning a task to a MEMBER who IS assigned to the project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Client review', assigneeId: assignedMembershipId });

    expect(res.status).toBe(201);
    expect(res.body.assigneeId).toBe(assignedMembershipId);
  });

  it('TASK-04: allows assigning to an OWNER even without an explicit ProjectAssignment', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Owner self-assign', assigneeId: ownerMembershipId });

    expect(res.status).toBe(201);
  });

  it('rejects a milestoneId that does not belong to this project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Bad milestone', milestoneId: 'not-a-real-milestone-id' });

    expect(res.status).toBe(404);
  });

  it('accepts a valid milestoneId belonging to this project', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Kickoff notes', milestoneId: milestone.id });

    expect(res.status).toBe(201);
    expect(res.body.milestoneId).toBe(milestone.id);
  });

  it('TASK-03: filters the task list by status', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Already done', status: 'DONE' });

    const res = await request(app.getHttpServer())
      .get(
        `/api/v1/organizations/${org.id}/projects/${project.id}/tasks?status=DONE`,
      )
      .set('x-test-user-id', owner.id);

    expect(res.status).toBe(200);
    expect(res.body.every((t: { status: string }) => t.status === 'DONE')).toBe(
      true,
    );
    expect(res.body.some((t: { id: string }) => t.id === created.body.id)).toBe(
      true,
    );
  });

  it('TASK-02: updating status is the same PATCH a kanban drag-drop would call', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', owner.id)
      .send({ title: 'Card to drag' });

    const moved = await request(app.getHttpServer())
      .patch(
        `/api/v1/organizations/${org.id}/projects/${project.id}/tasks/${created.body.id}`,
      )
      .set('x-test-user-id', owner.id)
      .send({ status: 'IN_PROGRESS' });

    expect(moved.status).toBe(200);
    expect(moved.body.status).toBe('IN_PROGRESS');
  });

  it('unassigned MEMBER still cannot reach the task list (project access, not task-level check)', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', unassignedMember.id);

    expect(res.status).toBe(404);
  });

  it('assigned MEMBER can list and delete their own task', async () => {
    const created = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${org.id}/projects/${project.id}/tasks`)
      .set('x-test-user-id', assignedMember.id)
      .send({ title: 'Temp task to delete' });

    const del = await request(app.getHttpServer())
      .delete(
        `/api/v1/organizations/${org.id}/projects/${project.id}/tasks/${created.body.id}`,
      )
      .set('x-test-user-id', assignedMember.id);

    expect(del.status).toBe(200);
  });
});
