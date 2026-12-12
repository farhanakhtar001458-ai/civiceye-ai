import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

import { env, isSupabaseConfigured } from './env';

/**
 * Session persistence adapter.
 * - Native: AsyncStorage (as before).
 * - Web: window.localStorage — AsyncStorage has no reliable web backend, which
 *   caused sessions (and token refresh) to vanish on reload, producing
 *   "Missing authorization token" errors from the API.
 */
const browserStorage = {
  getItem: (key: string): Promise<string | null> => {
    try {
      return Promise.resolve(globalThis.localStorage?.getItem(key) ?? null);
    } catch {
      return Promise.resolve(null); // storage blocked (private mode)
    }
  },
  setItem: (key: string, value: string): Promise<void> => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // ignore — session will just not persist
    }
    return Promise.resolve();
  },
  removeItem: (key: string): Promise<void> => {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // ignore
    }
    return Promise.resolve();
  },
};

/**
 * Supabase client for the app.
 * - Only the anon key ships in the app; all privileged work happens on the
 *   backend with the service-role key and in the DB via RLS.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: Platform.OS === 'web' ? browserStorage : AsyncStorage,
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
