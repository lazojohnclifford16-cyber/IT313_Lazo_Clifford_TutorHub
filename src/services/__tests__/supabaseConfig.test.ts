import { getSupabaseConfigIssues, isSupabaseConfigured } from '../supabase';

describe('Supabase environment validation', () => {
  it('reports missing or placeholder credentials', () => {
    // Jest does not load .env values for EXPO_PUBLIC_* unless they are set.
    const issues = getSupabaseConfigIssues();
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.join(' ')).toMatch(/EXPO_PUBLIC_SUPABASE/);
  });

  it('does not create a live client when credentials are missing', () => {
    expect(isSupabaseConfigured).toBe(false);
  });
});
