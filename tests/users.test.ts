import { describe, expect, it } from 'vitest';
import { app, createUser, useTestApp } from './helpers.js';

useTestApp();

describe('users', () => {
  it('lets a user update their own profile', async () => {
    const ada = await createUser('Ada');

    const update = await app.inject({
      method: 'PUT',
      url: `/users/${ada.id}`,
      headers: ada.auth,
      payload: { nickname: 'Ada L.' },
    });
    const profile = await app.inject({
      method: 'GET',
      url: `/users/${ada.id}`,
      headers: ada.auth,
    });

    expect(update.statusCode).toBe(204);
    expect(profile.json().nickname).toBe('Ada L.');
  });

  it("forbids changing someone else's profile", async () => {
    const ada = await createUser('Ada');
    const bob = await createUser('Bob');

    const update = await app.inject({
      method: 'PUT',
      url: `/users/${ada.id}`,
      headers: bob.auth,
      payload: { nickname: 'hacked' },
    });
    const remove = await app.inject({
      method: 'DELETE',
      url: `/users/${ada.id}`,
      headers: bob.auth,
    });

    expect(update.statusCode).toBe(403);
    expect(remove.statusCode).toBe(403);
  });

  it('returns 404 for an unknown user', async () => {
    const ada = await createUser('Ada');
    const response = await app.inject({
      method: 'GET',
      url: '/users/00000000-0000-4000-8000-000000000000',
      headers: ada.auth,
    });

    expect(response.statusCode).toBe(404);
  });

  it('returns 400 for an invalid id', async () => {
    const ada = await createUser('Ada');
    const response = await app.inject({
      method: 'GET',
      url: '/users/not-a-uuid',
      headers: ada.auth,
    });

    expect(response.statusCode).toBe(400);
  });
});
