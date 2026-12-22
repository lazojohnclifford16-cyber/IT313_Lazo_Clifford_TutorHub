import type { Profile, ProfileUpdateInput } from '../types';
import { base64ToUint8Array } from '../utils/base64';
import { ServiceError } from './errors';
import { demoGetProfile, demoUpdateProfile } from './localStore';
import { supabase } from './supabase';

/** Public Supabase Storage bucket that holds student profile photos. */
export const AVATAR_BUCKET = 'avatars';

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
        student_id: String(meta.student_id ?? ''),
        course: String(meta.course ?? ''),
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

/**
 * Uploads a profile photo (base64 JPEG from Expo Image Picker) to the public
 * `avatars` Storage bucket under the student's own folder, then returns the
 * public URL to save in profiles.avatar_url.
 *
 * In demo mode (no Supabase) the image stays on the device as a data URL.
 */
export async function uploadAvatar(userId: string, base64: string): Promise<string> {
  if (!supabase) {
    return `data:image/jpeg;base64,${base64}`;
  }

  const bytes = base64ToUint8Array(base64);
  const path = `${userId}/avatar-${Date.now()}.jpg`;

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, bytes, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) {
    throw new ServiceError(
      'UNKNOWN',
      `Could not upload your photo. Make sure the "avatars" bucket exists and is public. (${error.message})`,
    );
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new ServiceError('UNKNOWN', 'Could not get the URL of the uploaded photo.');
  }
  return data.publicUrl;
}
