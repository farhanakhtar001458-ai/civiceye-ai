/**
 * Jest env setup: provides deterministic, fake endpoint configuration so the
 * API client and env guards can be exercised. No real secrets ever appear here.
 */
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://unit-test.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-for-unit-tests-0123456789abcdef';
process.env.EXPO_PUBLIC_API_URL = 'https://api.unit-test.example';
