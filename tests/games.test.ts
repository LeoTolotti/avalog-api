import { describe, expect, it } from 'vitest';
import {
  addMember,
  app,
  createGroup,
  createUser,
  useTestApp,
} from './helpers.js';

useTestApp();

async function setup() {
  const ada = await createUser('Ada');
  const bob = await createUser('Bob');
  const eve = await createUser('Eve');
  const groupId = await createGroup(ada.auth);
  await addMember(ada.auth, groupId, bob.id);

  const game = (participants: { userId: string }[]) => ({
    groupId,
    result: 'EVIL_WIN',
    winType: 'ASSASSINATION',
    participants: participants.map((p, index) => ({
      userId: p.userId,
      role: index === 0 ? 'MERLIN' : 'ASSASSIN',
      faction: index === 0 ? 'GOOD' : 'EVIL',
    })),
  });

  return { ada, bob, eve, groupId, game };
}

describe('games', () => {
  it('lets a member register a game', async () => {
    const { ada, bob, game } = await setup();

    const create = await app.inject({
      method: 'POST',
      url: '/games',
      headers: bob.auth,
      payload: game([{ userId: ada.id }, { userId: bob.id }]),
    });
    const fetched = await app.inject({
      method: 'GET',
      url: `/games/${create.json().id}`,
      headers: bob.auth,
    });

    expect(create.statusCode).toBe(201);
    expect(fetched.json().participants).toHaveLength(2);
  });

  it('rejects outsiders and participants outside the group', async () => {
    const { ada, bob, eve, game } = await setup();

    const byOutsider = await app.inject({
      method: 'POST',
      url: '/games',
      headers: eve.auth,
      payload: game([{ userId: ada.id }]),
    });
    const withOutsider = await app.inject({
      method: 'POST',
      url: '/games',
      headers: bob.auth,
      payload: game([{ userId: ada.id }, { userId: eve.id }]),
    });

    expect(byOutsider.statusCode).toBe(403);
    expect(withOutsider.statusCode).toBe(400);
  });

  it('only lets group admins edit or delete a game', async () => {
    const { ada, bob, game } = await setup();
    const create = await app.inject({
      method: 'POST',
      url: '/games',
      headers: bob.auth,
      payload: game([{ userId: ada.id }, { userId: bob.id }]),
    });
    const id = create.json().id;

    const memberDelete = await app.inject({
      method: 'DELETE',
      url: `/games/${id}`,
      headers: bob.auth,
    });
    const adminUpdate = await app.inject({
      method: 'PUT',
      url: `/games/${id}`,
      headers: ada.auth,
      payload: { notes: 'Merlin was found on the last vote' },
    });
    const adminDelete = await app.inject({
      method: 'DELETE',
      url: `/games/${id}`,
      headers: ada.auth,
    });

    expect(memberDelete.statusCode).toBe(403);
    expect(adminUpdate.statusCode).toBe(204);
    expect(adminDelete.statusCode).toBe(204);
  });

  it('replaces participants on update', async () => {
    const { ada, bob, game } = await setup();
    const create = await app.inject({
      method: 'POST',
      url: '/games',
      headers: ada.auth,
      payload: game([{ userId: ada.id }, { userId: bob.id }]),
    });
    const id = create.json().id;

    await app.inject({
      method: 'PUT',
      url: `/games/${id}`,
      headers: ada.auth,
      payload: { participants: game([{ userId: bob.id }]).participants },
    });
    const fetched = await app.inject({
      method: 'GET',
      url: `/games/${id}`,
      headers: ada.auth,
    });

    expect(fetched.json().participants).toEqual([
      expect.objectContaining({ userId: bob.id, role: 'MERLIN' }),
    ]);
  });
});
