/**
 * Centralized environment access. Only EXPO_PUBLIC_* variables are readable
 * in the app; secrets live exclusively on the backend.
 */
export const env = {
  supabaseUrl:
    process.env.EXPO_PUBLIC_SUPABASE_URL ??
    'https://dhiuwodwerqptzphrkki.supabase.co',
  supabaseAnonKey:
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
    'sb_publishable_CRQBXuDa5FNawmqociOuaQ_JMQSy18B',
  apiBaseUrl:
    process.env.EXPO_PUBLIC_API_URL ??
    'https://civiceye-ai-api.onrender.com',
} as const;

export function isSupabaseConfigured(): boolean {
  return (
    env.supabaseUrl.startsWith('http') &&
    env.supabaseAnonKey.length > 20 &&
    !env.supabaseUrl.includes('YOUR-PROJECT')
  );
}

export function isApiConfigured(): boolean {
  return env.apiBaseUrl.startsWith('http') && !env.apiBaseUrl.includes('YOUR-BACKEND');
}
