import { describe, it, expect, beforeEach } from 'bun:test';
import { authedApi, type Api, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createRole } from '#tests/helpers/roles';

// Starred issues: PUT/DELETE /issues/:issueId/favorite act on the caller, and
// GET /projects/:projectKey/issues/favorites lists the caller's stars in that project
// for the Starred group of the sidebar.

interface Member {
  api: Api;
  userId: string;
}

async function setup() {
  const u = await signUpTestUser();
  const asOwner = authedApi(u.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const view = (await asOwner.projects({ projectKey: 'MKT' }).get()).data!;
  return { asOwner, columnId: view.columns[0].id };
}

async function addMember(asOwner: Api, roleId?: number): Promise<Member> {
  const u = await signUpTestUser();
  const invite = await asOwner
    .projects({ projectKey: 'MKT' })
    .invites.post({ email: u.email, role: 'member', roleId });
  const api = authedApi(u.cookie);
  await api.invites({ token: invite.data!.token }).accept.post();
  return { api, userId: u.userId };
}

async function createIssue(client: Api, columnId: number, title = 'Task') {
  return (await client.projects({ projectKey: 'MKT' }).issues.post({ columnId, title })).data!;
}

function favorites(client: Api, projectKey = 'MKT') {
  return client.projects({ projectKey }).issues.favorites.get();
}

async function favoriteIds(client: Api, projectKey = 'MKT') {
  return (await favorites(client, projectKey)).data!.map((i) => i.id);
}

describe('starred issues', () => {
  beforeEach(resetDb);

  it('stars an issue for the caller and lists it with identifier and title', async () => {
    const { asOwner, columnId } = await setup();
    await createIssue(asOwner, columnId, 'Other');
    const epic = await createIssue(asOwner, columnId, 'Release 2.4 regression');
    expect((await favorites(asOwner)).data).toEqual([]);

    const added = await asOwner.issues({ issueId: epic.id }).favorite.put();
    expect(added.status).toBe(204);

    const list = await favorites(asOwner);
    expect(list.status).toBe(200);
    expect(list.data).toMatchObject([
      {
        id: epic.id,
        sequenceNumber: epic.sequenceNumber,
        identifier: `MKT-${epic.sequenceNumber}`,
        title: 'Release 2.4 regression',
        archived: false,
      },
    ]);

    const removed = await asOwner.issues({ issueId: epic.id }).favorite.delete();
    expect(removed.status).toBe(204);
    expect((await favorites(asOwner)).data).toEqual([]);
  });

  it('is idempotent when starring twice or unstarring an issue without a star', async () => {
    const { asOwner, columnId } = await setup();
    const { id } = await createIssue(asOwner, columnId);

    expect((await asOwner.issues({ issueId: id }).favorite.delete()).status).toBe(204);
    expect((await asOwner.issues({ issueId: id }).favorite.put()).status).toBe(204);
    expect((await asOwner.issues({ issueId: id }).favorite.put()).status).toBe(204);
    expect(await favoriteIds(asOwner)).toEqual([id]);
  });

  it('is personal to the caller and lists the stars by issue number', async () => {
    const { asOwner, columnId } = await setup();
    const member = await addMember(asOwner);
    const first = await createIssue(asOwner, columnId);
    const second = await createIssue(asOwner, columnId);
    const third = await createIssue(asOwner, columnId);

    await asOwner.issues({ issueId: second.id }).favorite.put();
    await asOwner.issues({ issueId: first.id }).favorite.put();
    await member.api.issues({ issueId: third.id }).favorite.put();

    expect(await favoriteIds(asOwner)).toEqual([first.id, second.id]);
    expect(await favoriteIds(member.api)).toEqual([third.id]);
  });

  it('needs only work_items:read and is refused without it', async () => {
    const { asOwner, columnId } = await setup();
    const { id } = await createIssue(asOwner, columnId);

    const readRole = await createRole(asOwner, 'MKT', {
      name: 'Reader',
      permissions: { work_items: { read: true } },
    });
    const reader = await addMember(asOwner, readRole.data!.id);
    expect((await reader.api.issues({ issueId: id }).favorite.put()).status).toBe(204);
    expect(await favoriteIds(reader.api)).toEqual([id]);

    const noneRole = await createRole(asOwner, 'MKT', { name: 'None', permissions: {} });
    const noAccess = await addMember(asOwner, noneRole.data!.id);
    expect((await favorites(noAccess.api)).status).toBe(403);
    expect((await noAccess.api.issues({ issueId: id }).favorite.put()).status).toBe(403);
    expect((await noAccess.api.issues({ issueId: id }).favorite.delete()).status).toBe(403);

    const outsider = authedApi((await signUpTestUser()).cookie);
    expect((await favorites(outsider)).status).toBe(403);
    expect((await outsider.issues({ issueId: id }).favorite.put()).status).toBe(403);
    expect((await outsider.issues({ issueId: id }).favorite.delete()).status).toBe(403);
  });

  it('returns 404 for a missing issue', async () => {
    const { asOwner } = await setup();
    expect((await asOwner.issues({ issueId: 999999 }).favorite.put()).status).toBe(404);
    expect((await asOwner.issues({ issueId: 999999 }).favorite.delete()).status).toBe(404);
  });

  it('closes the list to a member who leaves the project', async () => {
    const { asOwner, columnId } = await setup();
    const member = await addMember(asOwner);
    const { id } = await createIssue(asOwner, columnId);
    await member.api.issues({ issueId: id }).favorite.put();
    expect(await favoriteIds(member.api)).toEqual([id]);

    await asOwner.projects({ projectKey: 'MKT' }).members({ userId: member.userId }).delete();

    expect((await favorites(member.api)).status).toBe(403);
  });

  it('keeps an archived issue listed and drops a deleted one', async () => {
    const { asOwner, columnId } = await setup();
    const archived = await createIssue(asOwner, columnId);
    const deleted = await createIssue(asOwner, columnId);
    await asOwner.issues({ issueId: archived.id }).favorite.put();
    await asOwner.issues({ issueId: deleted.id }).favorite.put();

    await asOwner.issues({ issueId: archived.id }).archive.post();
    await asOwner.issues({ issueId: deleted.id }).delete();

    expect((await favorites(asOwner)).data).toMatchObject([{ id: archived.id, archived: true }]);
  });

  it('lists a starred issue under the project it was moved to', async () => {
    const { asOwner, columnId } = await setup();
    const ops = (await createProject(asOwner, { key: 'OPS', name: 'Operations' })).data!;
    const { id } = await createIssue(asOwner, columnId);
    await asOwner.issues({ issueId: id }).favorite.put();
    expect(await favoriteIds(asOwner, 'OPS')).toEqual([]);

    await asOwner.issues({ issueId: id }).move.post({ projectId: ops.id });

    expect(await favoriteIds(asOwner)).toEqual([]);
    expect((await favorites(asOwner, 'OPS')).data).toMatchObject([{ id, identifier: 'OPS-1' }]);
  });
});
