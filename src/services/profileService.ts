import type { Profile, ProfileUpdateInput } from '../types';
import { ServiceError } from './errors';
import { demoGetProfile, demoUpdateProfile } from './localStore';
import { supabase } from './supabase';

export async function getProfile(userId: string): Promise<Profile> {
  if (!supabase) {
    return demoGetProfile(userId);
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) {
    // The database trigger normally creates the profile on sign-up.
    // If it is missing (for example an older account), create it from auth metadata.
    const { data: authData } = await supabase.auth.getUser();
    const meta = (authData.user?.user_metadata ?? {}) as Record<string, unknown>;
    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: userId,
        email: authData.user?.email ?? '',
        full_name: String(meta.full_name ?? 'Student'),
        student_number: String(meta.student_number ?? ''),
        program: String(meta.program ?? ''),
        year_level: Number(meta.year_level ?? 1),
        avatar_url: null,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      throw new ServiceError('NOT_FOUND', 'Profile not found.');
    }
    return inserted as Profile;
  }
  return data as Profile;
}

export async function updateProfile(
  userId: string,
  patch: ProfileUpdateInput,
): Promise<Profile> {
  if (!supabase) {
    return demoUpdateProfile(userId, patch);
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new ServiceError('UNKNOWN', error?.message ?? 'Could not save your profile.');
  }
  return data as Profile;
}
