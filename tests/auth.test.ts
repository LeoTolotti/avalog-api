import { describe, expect, it } from 'vitest';
import { app, useTestApp } from './helpers.js';

useTestApp();

const credentials = { email: 'ada@test.com', password: 'secret123' };

describe('auth', () => {
  it('registers a user and never returns the password', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { ...credentials, nickname: 'Ada' },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.any(String),
      email: credentials.email,
    });
  });

  it('rejects a duplicate email with 409', async () => {
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: credentials,
    });
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: credentials,
    });

    expect(response.statusCode).toBe(409);
  });

  it('rejects an invalid body with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'not-an-email', password: '1' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe('Validation error');
  });

  it('logs in and returns a token', async () => {
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: credentials,
    });
    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: credentials,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().token).toEqual(expect.any(String));
  });

  it('gives the same 401 for unknown email and wrong password', async () => {
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: credentials,
    });

    const unknown = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'nobody@test.com', password: 'secret123' },
    });
    const wrongPassword = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { ...credentials, password: 'wrong-pass' },
    });

    expect(unknown.statusCode).toBe(401);
    expect(wrongPassword.statusCode).toBe(401);
    expect(unknown.json()).toEqual(wrongPassword.json());
  });

  it('requires a token on protected routes', async () => {
    const response = await app.inject({ method: 'GET', url: '/users' });
    expect(response.statusCode).toBe(401);
  });
});
