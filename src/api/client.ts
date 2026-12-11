/**
 * Central API client for the CivicEye backend.
 * - Single place for base URL, auth header, timeouts, bounded retries.
 * - Never throws raw network errors at screens; produces readable messages.
 * - Retries only idempotent-safe GETs (or when explicitly allowed) with
 *   exponential backoff, max 2 retries — no infinite loops.
 */
import { env } from '../lib/env';

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  token?: string;
  body?: unknown;
  /** ms; default 15000 */
  timeoutMs?: number;
  /** Extra attempts for GETs on network failure. Default 2. */
  retries?: number;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (!env.apiBaseUrl.startsWith('http')) {
    throw new ApiError('Backend URL is not configured (EXPO_PUBLIC_API_URL).', undefined, false);
  }

  const {
    method = 'GET',
    token,
    body,
    timeoutMs = 15_000,
    retries = method === 'GET' ? 2 : 0,
    signal,
    headers = {},
  } = options;

  const url = `${env.apiBaseUrl.replace(/\/$/, '')}${path}`;
  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort);

    try {
      const res = await fetch(url, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      if (!res.ok) {
        let message = `Request failed (${res.status}).`;
        try {
          const parsed = (await res.json()) as { error?: string; message?: string };
          message = parsed.error || parsed.message || message;
        } catch {
          // Non-JSON error body — keep generic message.
        }
        // 4xx (except 429) are not retryable; 5xx/429 are.
        const retryable = res.status >= 500 || res.status === 429;
        throw new ApiError(message, res.status, retryable);
      }

      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    } catch (e) {
      if (e instanceof ApiError) {
        lastError = e;
        if (!e.retryable || attempt === retries) throw e;
      } else if (signal?.aborted) {
        throw new ApiError('Request cancelled.', undefined, false);
      } else {
        lastError = new ApiError(
          'Network error. Check your connection and retry.',
          undefined,
          true,
        );
        if (attempt === retries) throw lastError;
      }
      await sleep(400 * 2 ** attempt); // 400ms, 800ms — bounded backoff
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError ?? new ApiError('Request failed.', undefined, true);
}
