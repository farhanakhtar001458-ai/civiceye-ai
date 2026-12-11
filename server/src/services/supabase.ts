import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadConfig } from '../config';

let client: SupabaseClient | null = null;

/** Service-role client (bypasses RLS — backend is the trusted boundary). */
export function supabaseAdmin(): SupabaseClient {
  if (!client) {
    const config = loadConfig();
    client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return client;
}

export function resetSupabaseClient(): void {
  client = null;
}
