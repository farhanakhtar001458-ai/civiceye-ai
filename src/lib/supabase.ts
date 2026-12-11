import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-url-polyfill/auto';

import { env, isSupabaseConfigured } from './env';

/**
 * Supabase client for the mobile app.
 * - Session persisted via AsyncStorage (expo-secure-store adapter is a future
 *   hardening item tracked in the blueprint).
 * - Only the anon key ships in the app; all privileged work happens on the
 *   backend with the service-role key and in the DB via RLS.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env and set EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY.',
    );
  }
  return supabase;
}
