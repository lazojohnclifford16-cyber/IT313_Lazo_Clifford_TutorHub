import type { AuthUser, LoginInput, RegisterInput } from '../types';
import { ServiceError } from './errors';
import {
  demoGetCurrentUser,
  demoSignIn,
  demoSignOut,
  demoSignUp,
} from './localStore';
import { supabase } from './supabase';

function mapAuthError(message: string): ServiceError {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return new ServiceError('INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return new ServiceError('EMAIL_EXISTS', 'An account with this email already exists.');
  }
  if (lower.includes('email not confirmed')) {
    return new ServiceError('EMAIL_NOT_CONFIRMED', 'Confirm your email first, then log in.');
  }
  if (lower.includes('password')) {
    return new ServiceError('UNKNOWN', 'Password must be at least 6 characters.');
  }
  return new ServiceError('UNKNOWN', message || 'Authentication failed. Please try again.');
}

export async function signUp(input: RegisterInput): Promise<AuthUser> {
  if (!supabase) {
    return demoSignUp(input);
  }

  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        student_number: input.studentNumber.trim(),
        program: input.program.trim(),
        year_level: input.yearLevel,
      },
    },
  });

  if (error) throw mapAuthError(error.message);
  if (!data.session || !data.user) {
    // Email confirmation is enabled on this Supabase project.
    throw new ServiceError(
      'EMAIL_CONFIRMATION_REQUIRED',
      'Account created. Check your email inbox to confirm it, then log in.',
    );
  }
  return { id: data.user.id, email: data.user.email ?? email };
}

export async function signIn(input: LoginInput): Promise<AuthUser> {
  if (!supabase) {
    return demoSignIn(input.email, input.password);
  }

  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: input.password,
  });
  if (error) throw mapAuthError(error.message);
  if (!data.user) throw new ServiceError('INVALID_CREDENTIALS', 'Incorrect email or password.');
  return { id: data.user.id, email: data.user.email ?? email };
}

export async function signOut(): Promise<void> {
  if (!supabase) {
    return demoSignOut();
  }
  const { error } = await supabase.auth.signOut();
  if (error) throw new ServiceError('UNKNOWN', error.message);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!supabase) {
    return demoGetCurrentUser();
  }
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return { id: user.id, email: user.email ?? '' };
}

/** Keeps the Zustand auth store in sync with Supabase session changes. */
export function subscribeToAuthChanges(
  listener: (user: AuthUser | null) => void,
): () => void {
  if (!supabase) {
    return () => undefined;
  }
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user;
    listener(user ? { id: user.id, email: user.email ?? '' } : null);
  });
  return () => data.subscription.unsubscribe();
}
