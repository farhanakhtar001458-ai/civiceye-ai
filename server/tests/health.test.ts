import { beforeEach, describe, expect, it, vi } from 'vitest';

process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
// Shaped like a real legacy service_role JWT so describeKey classifies it.
const fakePayload = Buffer.from(
  JSON.stringify({ iss: 'supabase', ref: 'unit-test', role: 'service_role', iat: 1, exp: 2112586662 }),
).toString('base64url');
process.env.SUPABASE_SERVICE_ROLE_KEY = `header.${fakePayload}.signature`;
process.env.SUPABASE_JWT_SECRET = 'test-jwt-secret-min-10-chars';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  list: vi.fn(),
  analyzeImage: vi.fn(),
}));

vi.mock('../src/services/supabase', () => ({
  supabaseAdmin: () => ({
    rpc: mocks.rpc,
    storage: { from: () => ({ list: mocks.list }) },
  }),
}));

vi.mock('../src/services/gemini', () => ({
  analyzeImage: mocks.analyzeImage,
}));

import { resetConfigCache } from '../src/config';
import { deepDiagnostics, describeKey } from '../src/routes/health';

/** Builds a base64url payload segment like a real legacy Supabase JWT. */
function legacyJwt(role: string, ref: string): string {
  const payload = Buffer.from(JSON.stringify({ iss: 'supabase', ref, role, iat: 1, exp: 2112586662 })).toString(
    'base64url',
  );
  return `header.${payload}.signature`;
}

describe('describeKey', () => {
  it('identifies publishable keys without exposing them', () => {
    const key = 'sb_publishable_CRQBXuDa5FNawmqociOuaQ_JMQSy18B';
    expect(describeKey(key)).toEqual({ kind: 'publishable', length: key.length });
  });

  it('identifies secret keys without exposing them', () => {
    const key = 'sb_secret_rEOaNabcdefghijklmnop';
    expect(describeKey(key)).toEqual({ kind: 'secret', length: key.length });
  });

  it('extracts role and ref from legacy JWTs', () => {
    expect(describeKey(legacyJwt('service_role', 'dhiuwodwerqptzphrkki'))).toEqual({
      kind: 'legacy-jwt',
      role: 'service_role',
      ref: 'dhiuwodwerqptzphrkki',
      length: legacyJwt('service_role', 'dhiuwodwerqptzphrkki').length,
    });
  });

  it('flags malformed keys', () => {
    const key = 'not-a-key-at-all-1234567890';
    expect(describeKey(key)).toEqual({ kind: 'malformed', length: key.length });
  });
});

describe('deepDiagnostics', () => {
  beforeEach(() => {
    resetConfigCache();
    mocks.rpc.mockReset();
    mocks.list.mockReset();
    mocks.analyzeImage.mockReset();
  });

  it('reports healthy probes and never leaks the configured key', async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    mocks.list.mockResolvedValue({ data: [], error: null });

    const out = await deepDiagnostics();
    const json = JSON.stringify(out);

    expect(out.status).toBe('ok');
    expect(out.rpc).toEqual({ ok: true, rows: 0 });
    expect(out.storage).toEqual({ ok: true });
    expect(out.config).toMatchObject({
      urlHost: 'unit-test.supabase.co',
      jwtSecretSet: true,
      key: { kind: 'legacy-jwt' },
      geminiKeySet: false,
    });
    expect(out.gemini).toEqual({ ok: false, error: 'GEMINI_API_KEY not set (AI analysis uses fallback)' });
    expect(out.aiProbe).toEqual({ ok: false, error: 'GEMINI_API_KEY not set' });
    expect(json).not.toContain(process.env.SUPABASE_SERVICE_ROLE_KEY);
    expect(json).not.toContain(process.env.SUPABASE_JWT_SECRET);
  });

  it('runs the full analyzeImage probe when a Gemini key is configured', async () => {
    process.env.GEMINI_API_KEY = 'fake-gemini-key-0123456789';
    resetConfigCache();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    mocks.list.mockResolvedValue({ data: [], error: null });
    mocks.analyzeImage.mockResolvedValue({ ok: false, reason: 'Gemini HTTP 404' });
    try {
      const out = await deepDiagnostics();
      expect(out.aiProbe).toEqual({ ok: false, error: 'Gemini HTTP 404' });
      expect(out.config?.geminiModel).toBe('gemini-2.5-flash');
      expect(mocks.analyzeImage).toHaveBeenCalledOnce();
      expect(JSON.stringify(out)).not.toContain('fake-gemini-key-0123456789');
    } finally {
      delete process.env.GEMINI_API_KEY;
      resetConfigCache();
    }
  });

  it('probes Gemini only when a key is configured, without leaking it', async () => {
    process.env.GEMINI_API_KEY = 'fake-gemini-key-0123456789';
    resetConfigCache();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    mocks.list.mockResolvedValue({ data: [], error: null });
    mocks.analyzeImage.mockResolvedValue({ ok: true, analysis: {}, raw: {} });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const out = await deepDiagnostics();
      expect(out.gemini).toEqual({ ok: true });
      expect(out.config?.geminiKeySet).toBe(true);
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(String(fetchMock.mock.calls[0][0])).toContain('generativelanguage.googleapis.com');
      expect(JSON.stringify(out)).not.toContain('fake-gemini-key-0123456789');
    } finally {
      vi.unstubAllGlobals();
      delete process.env.GEMINI_API_KEY;
      resetConfigCache();
    }
  });

  it('surfaces Supabase errors from failed probes', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'Invalid API Key' } });
    mocks.list.mockResolvedValue({ data: null, error: { message: 'Bucket not found' } });

    const out = await deepDiagnostics();

    expect(out.rpc).toEqual({ ok: false, error: 'Invalid API Key' });
    expect(out.storage).toEqual({ ok: false, error: 'Bucket not found' });
    expect(out.status).toBe('ok');
  });

  it('captures thrown probe failures (network down, timeouts)', async () => {
    mocks.rpc.mockRejectedValue(new Error('Failed to fetch'));
    mocks.list.mockRejectedValue(new Error('storage probe timed out after 8000ms'));

    const out = await deepDiagnostics();

    expect(out.rpc).toEqual({ ok: false, error: 'Failed to fetch' });
    expect(out.storage).toEqual({ ok: false, error: 'storage probe timed out after 8000ms' });
  });
});
