import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

function isRealValue(value: string): boolean {
  return value.length > 0 && !value.startsWith('YOUR_');
}

/**
 * The app talks to Supabase when valid public credentials are present in `.env`.
 * Otherwise it falls back to the local demo store so the UI still works for
 * offline presentations and tests.
 *
 * Only the publishable (anon) key is used here. The service role key must
 * never be shipped in the mobile app.
 */
export const isSupabaseConfigured = isRealValue(supabaseUrl) && isRealValue(supabasePublishableKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add credentials to the .env file.');
  }
  return supabase;
}
