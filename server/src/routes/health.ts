import { Router } from 'express';

import { loadConfig } from '../config';
import { analyzeImage } from '../services/gemini';
import { supabaseAdmin } from '../services/supabase';

/** 1×1 red PNG — enough to exercise the exact production analyzeImage path. */
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export const healthRouter = Router();

/** Liveness/readiness probe for Render — no secrets, no DB writes. */
healthRouter.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'civiceye-api', time: new Date().toISOString() });
});

/** Shape of GET /healthz/deep — typed so tests can assert field-by-field. */
export interface DiagnosticsReport {
  time: string;
  status: 'ok' | 'error';
  error?: string;
  config?: {
    urlHost: string;
    storageBucket: string;
    jwtSecretSet: boolean;
    key: Record<string, unknown>;
    geminiKeySet: boolean;
    geminiModel: string;
  };
  rpc?: { ok: boolean; error?: string; rows?: number };
  storage?: { ok: boolean; error?: string };
  gemini?: { ok: boolean; error?: string };
  aiProbe?: { ok: boolean; error?: string };
}

/**
 * Classifies the configured Supabase key WITHOUT exposing it.
 * Legacy JWTs are base64 payloads (not secret — the signature is);
 * we surface only kind / role / ref / length.
 */
export function describeKey(key: string): Record<string, unknown> {
  if (key.startsWith('sb_publishable_')) return { kind: 'publishable', length: key.length };
  if (key.startsWith('sb_secret_')) return { kind: 'secret', length: key.length };
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
        role?: string;
        ref?: string;
      };
      return { kind: 'legacy-jwt', role: payload.role ?? null, ref: payload.ref ?? null, length: key.length };
    } catch {
      // fall through to malformed
    }
  }
  return { kind: 'malformed', length: key.length };
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}

/**
 * Masked connectivity diagnostics (GET /healthz/deep).
 *
 * Answers one question: can this backend reach Supabase with the
 * credentials it has? Reports config shape (host, key kind/role — never
 * the key itself) plus live rpc/storage probe results and their error
 * messages (Supabase errors contain no secret material).
 */
export async function deepDiagnostics(): Promise<DiagnosticsReport> {
  const out: DiagnosticsReport = { time: new Date().toISOString(), status: 'ok' };
  try {
    const config = loadConfig();
    let urlHost = 'unparsable';
    try {
      urlHost = new URL(config.SUPABASE_URL).host;
    } catch {
      // keep sentinel
    }
    out.config = {
      urlHost,
      storageBucket: config.STORAGE_BUCKET,
      jwtSecretSet: Boolean(config.SUPABASE_JWT_SECRET),
      key: describeKey(config.SUPABASE_SERVICE_ROLE_KEY),
      geminiKeySet: Boolean(config.GEMINI_API_KEY),
      geminiModel: config.GEMINI_MODEL,
    };

    try {
      const rpc = await withTimeout(
        supabaseAdmin().rpc('leaderboard', { p_scope: 'overall' }),
        8000,
        'rpc probe',
      );
      out.rpc = rpc.error
        ? { ok: false, error: rpc.error.message }
        : { ok: true, rows: Array.isArray(rpc.data) ? rpc.data.length : 0 };
    } catch (e) {
      out.rpc = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }

    try {
      const list = await withTimeout(
        supabaseAdmin().storage.from(config.STORAGE_BUCKET).list('', { limit: 1 }),
        8000,
        'storage probe',
      );
      out.storage = list.error ? { ok: false, error: list.error.message } : { ok: true };
    } catch (e) {
      out.storage = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }

    // Gemini connectivity (read-only models list; never sends the key anywhere
    // except Google's own endpoint). Missing key is reported, not an error —
    // AI analysis degrades to the safe fallback category.
    if (config.GEMINI_API_KEY) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
          config.GEMINI_API_KEY,
        )}`;
        const res = await withTimeout(fetch(url), 8000, 'gemini probe');
        out.gemini = res.ok
          ? { ok: true }
          : { ok: false, error: `HTTP ${res.status} ${res.statusText}`.trim() };
      } catch (e) {
        out.gemini = { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    } else {
      out.gemini = { ok: false, error: 'GEMINI_API_KEY not set (AI analysis uses fallback)' };
    }

    // Full-path AI probe: runs the exact analyzeImage() used by report
    // submission (image + system prompt + Zod schema). Its reason pinpoints
    // where the real pipeline breaks (HTTP, timeout, schema, safety…).
    if (config.GEMINI_API_KEY) {
      try {
        const result = await withTimeout(
          analyzeImage({ imageBase64: TINY_PNG_BASE64, mimeType: 'image/png', description: 'probe' }),
          30_000,
          'ai probe',
        );
        out.aiProbe = result.ok ? { ok: true } : { ok: false, error: result.reason };
      } catch (e) {
        out.aiProbe = { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    } else {
      out.aiProbe = { ok: false, error: 'GEMINI_API_KEY not set' };
    }
  } catch (e) {
    out.status = 'error';
    out.error = e instanceof Error ? e.message : String(e);
  }
  return out;
}

healthRouter.get('/deep', async (_req, res) => {
  res.json(await deepDiagnostics());
});
