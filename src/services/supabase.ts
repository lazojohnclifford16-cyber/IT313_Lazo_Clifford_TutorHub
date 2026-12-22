import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const supabasePublishableKey = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

function isRealValue(value: string): boolean {
  return value.length > 0 && !value.startsWith('YOUR_');
}

/** True when the key looks like a secret key instead of a publishable key. */
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  if (key.toLowerCase().includes('service_role')) return true;
  return false;
}

/**
 * Returns a list of problems with the Supabase environment variables.
 * An empty list means the app can use the live Supabase backend.
 */
export function getSupabaseConfigIssues(): string[] {
  const issues: string[] = [];

  if (!isRealValue(supabaseUrl)) {
    issues.push('EXPO_PUBLIC_SUPABASE_URL is missing or is still a placeholder.');
  } else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl)) {
    issues.push('EXPO_PUBLIC_SUPABASE_URL must be a project URL like https://<project>.supabase.co.');
  }

  if (!isRealValue(supabasePublishableKey)) {
    issues.push(
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing or is still a placeholder.',
    );
  } else if (isSecretKey(supabasePublishableKey)) {
    issues.push('The key is a secret/service role key. Use only the publishable key in the app.');
  }

  return issues;
}

const configIssues = getSupabaseConfigIssues();

/**
 * The app talks to Supabase when valid public credentials are present in `.env`.
 * Otherwise it falls back to the local demo store so the UI still works for
 * offline presentations and tests.
 *
 * Only the publishable (anon) key is used here. The service role key must
 * never be shipped in the mobile app.
 */
export const isSupabaseConfigured = configIssues.length === 0;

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
    throw new Error(
      `Supabase is not configured. ${getSupabaseConfigIssues().join(' ')}`,
    );
  }
  return supabase;
}
