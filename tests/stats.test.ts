import { describe, expect, it } from 'vitest';
import {
  addMember,
  app,
  createGroup,
  createUser,
  useTestApp,
} from './helpers.js';

useTestApp();

type Auth = Record<string, string>;

async function setup() {
  const ada = await createUser('Ada');
  const bob = await createUser('Bob');
  const eve = await createUser('Eve');
  const groupId = await createGroup(ada.auth);
  await addMember(ada.auth, groupId, bob.id);
  await addMember(ada.auth, groupId, eve.id);
  return { ada, bob, eve, groupId };
}

function recordGame(
  auth: Auth,
  groupId: string,
  result: 'GOOD_WIN' | 'EVIL_WIN',
  players: { userId: string; role: string; faction: 'GOOD' | 'EVIL' }[],
) {
  return app.inject({
    method: 'POST',
    url: '/games',
    headers: auth,
    payload: { groupId, result, participants: players },
  });
}

async function statsOf(auth: Auth, userId: string) {
  return (
    await app.inject({ method: 'GET', url: `/stats/${userId}`, headers: auth })
  ).json();
}

describe('statistics', () => {
  it('are updated when a game is recorded', async () => {
    const { ada, bob, groupId } = await setup();
    await recordGame(ada.auth, groupId, 'GOOD_WIN', [
      { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
      { userId: bob.id, role: 'ASSASSIN', faction: 'EVIL' },
    ]);
    await recordGame(ada.auth, groupId, 'EVIL_WIN', [
      { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
      { userId: bob.id, role: 'MORGANA', faction: 'EVIL' },
    ]);

    expect(await statsOf(ada.auth, ada.id)).toMatchObject({
      totalGames: 2,
      wins: 1,
      goodWins: 1,
      evilWins: 0,
      mostPlayedRole: 'MERLIN',
    });
    expect(await statsOf(ada.auth, bob.id)).toMatchObject({
      totalGames: 2,
      wins: 1,
      evilWins: 1,
      bestRole: 'MORGANA',
    });
  });

  it('follow participant changes and deletions', async () => {
    const { ada, bob, eve, groupId } = await setup();
    const created = await recordGame(ada.auth, groupId, 'GOOD_WIN', [
      { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
      { userId: bob.id, role: 'ASSASSIN', faction: 'EVIL' },
    ]);
    const gameId = created.json().id;

    // Bob is replaced by Eve
    await app.inject({
      method: 'PUT',
      url: `/games/${gameId}`,
      headers: ada.auth,
      payload: {
        participants: [
          { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
          { userId: eve.id, role: 'ASSASSIN', faction: 'EVIL' },
        ],
      },
    });
    expect((await statsOf(ada.auth, bob.id)).totalGames).toBe(0);
    expect((await statsOf(ada.auth, eve.id)).totalGames).toBe(1);

    // Changing the result flips the wins
    await app.inject({
      method: 'PUT',
      url: `/games/${gameId}`,
      headers: ada.auth,
      payload: { result: 'EVIL_WIN' },
    });
    expect((await statsOf(ada.auth, eve.id)).wins).toBe(1);
    expect((await statsOf(ada.auth, ada.id)).wins).toBe(0);

    await app.inject({
      method: 'DELETE',
      url: `/games/${gameId}`,
      headers: ada.auth,
    });
    expect(await statsOf(ada.auth, ada.id)).toMatchObject({
      totalGames: 0,
      wins: 0,
      mostPlayedRole: null,
      bestRole: null,
    });
  });
});

describe('leaderboard', () => {
  async function playThree() {
    const ctx = await setup();
    const { ada, bob, eve, groupId } = ctx;
    // Ada wins 2/2 as Merlin, Bob wins 1/3, Eve plays once and loses
    await recordGame(ada.auth, groupId, 'GOOD_WIN', [
      { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
      { userId: bob.id, role: 'ASSASSIN', faction: 'EVIL' },
    ]);
    await recordGame(ada.auth, groupId, 'GOOD_WIN', [
      { userId: ada.id, role: 'MERLIN', faction: 'GOOD' },
      { userId: bob.id, role: 'MORGANA', faction: 'EVIL' },
    ]);
    await recordGame(ada.auth, groupId, 'EVIL_WIN', [
      { userId: bob.id, role: 'ASSASSIN', faction: 'EVIL' },
      { userId: eve.id, role: 'PERCIVAL', faction: 'GOOD' },
    ]);
    return ctx;
  }

  it('ranks by win rate and skips players without games', async () => {
    const { ada, bob, eve } = await playThree();
    const lonely = await createUser('Zed');

    const res = await app.inject({
      method: 'GET',
      url: '/stats/leaderboard',
      headers: ada.auth,
    });
    const ids = res.json().map((r: { userId: string }) => r.userId);

    expect(res.statusCode).toBe(200);
    expect(ids).toEqual([ada.id, bob.id, eve.id]);
    expect(ids).not.toContain(lonely.id);
  });

  it('accepts minGames from the query string', async () => {
    const { ada, eve } = await playThree();
    const res = await app.inject({
      method: 'GET',
      url: '/stats/leaderboard?minGames=2',
      headers: ada.auth,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().map((r: { userId: string }) => r.userId)).not.toContain(
      eve.id,
    );
  });

  it('filters by role', async () => {
    const { ada, bob } = await playThree();
    const res = await app.inject({
      method: 'GET',
      url: '/stats/leaderboard?role=ASSASSIN',
      headers: ada.auth,
    });

    expect(res.json()).toEqual([
      expect.objectContaining({ userId: bob.id, totalGames: 2, winRate: 0.5 }),
    ]);
  });
});
