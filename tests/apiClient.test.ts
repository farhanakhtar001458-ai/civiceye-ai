/**
 * API client behavior: timeouts/retries/status handling — the contract the
 * whole app depends on for safe network failure + retry semantics.
 */
import { ApiError, apiFetch } from '../src/api/client';

const ok = (data: unknown) =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(data),
  } as Response);

describe('apiFetch', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns parsed JSON on success', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(ok({ hello: 'world' }));
    const res = await apiFetch<{ hello: string }>('/api/ping');
    expect(res).toEqual({ hello: 'world' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('attaches the Authorization header when a token is provided', async () => {
    const spy = jest.spyOn(global, 'fetch').mockResolvedValueOnce(ok({}));
    await apiFetch('/api/ping', { token: 'jwt-token' });
    const init = spy.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt-token');
  });

  it('surfaces server error messages and does not retry 4xx', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 422,
      json: () => Promise.resolve({ error: 'Validation failed' }),
    } as Response);

    await expect(apiFetch('/api/ping', { retries: 2 })).rejects.toThrow('Validation failed');
    expect(global.fetch).toHaveBeenCalledTimes(1); // no retry on 422
  });

  it('retries 5xx up to the bounded limit then throws', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 503,
      json: () => Promise.resolve({ error: 'Unavailable' }),
    } as Response);

    await expect(apiFetch('/api/ping', { retries: 2 })).rejects.toThrow('Unavailable');
    expect(global.fetch).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it('converts network failures into a readable retryable ApiError', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

    const err = await apiFetch('/api/ping', { retries: 1 }).catch((e: ApiError) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toContain('Network error');
    expect((err as ApiError).retryable).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(2); // initial + 1 retry
  });

  it('fails fast when the API base URL is not configured', async () => {
    const original = process.env.EXPO_PUBLIC_API_URL;
    jest.isolateModules(() => {
      process.env.EXPO_PUBLIC_API_URL = '';
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { apiFetch: fresh } = require('../src/api/client') as typeof import('../src/api/client');
      expect(fresh('/api/ping')).rejects.toThrow('not configured');
    });
    process.env.EXPO_PUBLIC_API_URL = original;
  });
});
