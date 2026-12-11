import { beforeAll, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';

process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key-for-unit-tests-0123456789';
process.env.SUPABASE_JWT_SECRET = 'test-jwt-secret-min-10-chars';

import { requireAuth } from '../src/middleware/auth';
import { resetConfigCache } from '../src/config';

const SECRET = 'test-jwt-secret-min-10-chars';

function mockReqRes(token?: string) {
  const req = {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  } as unknown as Request;
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  } as unknown as Response & { statusCode: number; body: unknown };
  return { req, res };
}

describe('requireAuth middleware', () => {
  beforeAll(() => {
    resetConfigCache();
  });

  it('rejects requests without a token', async () => {
    const { req, res } = mockReqRes();
    let nextCalled = false;
    await requireAuth(req, res, (() => {
      nextCalled = true;
    }) as never);
    expect(res.statusCode).toBe(401);
    expect(nextCalled).toBe(false);
  });

  it('rejects garbage tokens', async () => {
    const { req, res } = mockReqRes('not-a-jwt');
    let nextCalled = false;
    await requireAuth(req, res, (() => {
      nextCalled = true;
    }) as never);
    expect(res.statusCode).toBe(401);
    expect(nextCalled).toBe(false);
  });

  it('accepts a valid Supabase-shaped HS256 JWT', async () => {
    const token = jwt.sign(
      { sub: 'user-uuid-1234', email: 'citizen@example.com', aud: 'authenticated' },
      SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const { req, res } = mockReqRes(token);
    let nextCalled = false;
    await requireAuth(req, res, (() => {
      nextCalled = true;
    }) as never);
    expect(nextCalled).toBe(true);
    expect(req.user?.id).toBe('user-uuid-1234');
    expect(res.statusCode).toBe(0);
  });

  it('rejects tokens signed with a different secret', async () => {
    const token = jwt.sign(
      { sub: 'user-uuid-1234', aud: 'authenticated' },
      'attacker-secret',
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    // Falls back to supabase.auth.getUser network call — which will fail in
    // tests; we only assert it does NOT accept the forged token locally.
    const { req, res } = mockReqRes(token);
    let nextCalled = false;
    await requireAuth(req, res, (() => {
      nextCalled = true;
    }) as never).catch(() => undefined);
    expect(nextCalled).toBe(false);
  });

  it('rejects tokens with the wrong audience', async () => {
    const token = jwt.sign(
      { sub: 'user-uuid-1234', aud: 'someone-else' },
      SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const { req, res } = mockReqRes(token);
    let nextCalled = false;
    await requireAuth(req, res, (() => {
      nextCalled = true;
    }) as never).catch(() => undefined);
    expect(nextCalled).toBe(false);
  });
});
