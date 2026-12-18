import { afterAll, beforeEach } from 'vitest';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

export const app = buildApp({ jwtSecret: 'test-secret' });

export function useTestApp() {
  beforeEach(async () => {
    await app.ready();
    await prisma.$executeRawUnsafe(
      'TRUNCATE users, groups, memberships, games, game_participants, user_statistics, achievements, user_achievements CASCADE',
    );
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
}

let counter = 0;

/** Registers a user and returns its id and a bearer token. */
export async function createUser(nickname = 'Player') {
  counter += 1;
  const email = `${nickname.toLowerCase()}${counter}@test.com`;
  const password = 'secret123';

  const register = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password, nickname },
  });
  const login = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password },
  });

  return {
    id: register.json().id as string,
    email,
    auth: { authorization: `Bearer ${login.json().token}` },
  };
}

export async function createGroup(
  auth: Record<string, string>,
  name = 'Friday table',
) {
  const response = await app.inject({
    method: 'POST',
    url: '/groups',
    headers: auth,
    payload: { name },
  });
  return response.json().id as string;
}

export async function addMember(
  auth: Record<string, string>,
  groupId: string,
  userId: string,
) {
  return app.inject({
    method: 'POST',
    url: `/groups/${groupId}/members`,
    headers: auth,
    payload: { userId },
  });
}
