import { describe, expect, it } from 'vitest';
import {
  addMember,
  app,
  createGroup,
  createUser,
  useTestApp,
} from './helpers.js';

useTestApp();

describe('groups', () => {
  it('makes the creator the group admin', async () => {
    const ada = await createUser('Ada');
    const groupId = await createGroup(ada.auth);

    const members = await app.inject({
      method: 'GET',
      url: `/groups/${groupId}/members`,
      headers: ada.auth,
    });

    expect(members.json()).toEqual([
      expect.objectContaining({ id: ada.id, role: 'ADMIN' }),
    ]);
  });

  it('only lets admins rename, delete or add members', async () => {
    const ada = await createUser('Ada');
    const bob = await createUser('Bob');
    const eve = await createUser('Eve');
    const groupId = await createGroup(ada.auth);
    await addMember(ada.auth, groupId, bob.id);

    const rename = await app.inject({
      method: 'PUT',
      url: `/groups/${groupId}`,
      headers: bob.auth,
      payload: { name: 'Taken over' },
    });
    const add = await addMember(bob.auth, groupId, eve.id);
    const remove = await app.inject({
      method: 'DELETE',
      url: `/groups/${groupId}`,
      headers: bob.auth,
    });

    expect(rename.statusCode).toBe(403);
    expect(add.statusCode).toBe(403);
    expect(remove.statusCode).toBe(403);
  });

  it('lets an admin manage the group', async () => {
    const ada = await createUser('Ada');
    const bob = await createUser('Bob');
    const groupId = await createGroup(ada.auth);

    const add = await addMember(ada.auth, groupId, bob.id);
    const rename = await app.inject({
      method: 'PUT',
      url: `/groups/${groupId}`,
      headers: ada.auth,
      payload: { name: 'Sunday table' },
    });

    expect(add.statusCode).toBe(201);
    expect(rename.statusCode).toBe(204);
  });

  it('lets a member leave but not remove others', async () => {
    const ada = await createUser('Ada');
    const bob = await createUser('Bob');
    const eve = await createUser('Eve');
    const groupId = await createGroup(ada.auth);
    await addMember(ada.auth, groupId, bob.id);
    await addMember(ada.auth, groupId, eve.id);

    const kickEve = await app.inject({
      method: 'DELETE',
      url: `/groups/${groupId}/members/${eve.id}`,
      headers: bob.auth,
    });
    const leave = await app.inject({
      method: 'DELETE',
      url: `/groups/${groupId}/members/${bob.id}`,
      headers: bob.auth,
    });

    expect(kickEve.statusCode).toBe(403);
    expect(leave.statusCode).toBe(204);
  });

  it('returns 404 when the group does not exist', async () => {
    const ada = await createUser('Ada');
    const response = await app.inject({
      method: 'PUT',
      url: '/groups/00000000-0000-4000-8000-000000000000',
      headers: ada.auth,
      payload: { name: 'Ghost table' },
    });

    expect(response.statusCode).toBe(404);
  });
});
