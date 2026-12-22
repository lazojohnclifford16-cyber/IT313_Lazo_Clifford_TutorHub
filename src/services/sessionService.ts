import type { SessionCategory, TutoringSession } from '../types';
import { ServiceError } from './errors';
import { getDemoSessions } from './localStore';
import { supabase } from './supabase';

/** Loads all tutoring sessions, earliest first. */
export async function listSessions(): Promise<TutoringSession[]> {
  if (!supabase) {
    const sessions = await getDemoSessions();
    return [...sessions].sort(
      (a, b) => new Date(a.schedule_start).getTime() - new Date(b.schedule_start).getTime(),
    );
  }

  const { data, error } = await supabase
    .from('tutoring_sessions')
    .select('*')
    .order('schedule_start', { ascending: true });

  if (error) throw new ServiceError('UNKNOWN', error.message);
  return (data ?? []) as TutoringSession[];
}

export async function getSessionById(sessionId: string): Promise<TutoringSession> {
  if (!supabase) {
    const sessions = await getDemoSessions();
    const found = sessions.find((session) => session.id === sessionId);
    if (!found) throw new ServiceError('NOT_FOUND', 'This tutoring session was not found.');
    return found;
  }

  const { data, error } = await supabase
    .from('tutoring_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error || !data) {
    throw new ServiceError('NOT_FOUND', 'This tutoring session was not found.');
  }
  return data as TutoringSession;
}

export interface SessionFilterOptions {
  search?: string;
  category?: 'All' | SessionCategory;
}

/**
 * Filters sessions by subject or tutor name (case-insensitive) and category.
 * Pure function so it can be unit-tested.
 */
export function filterSessions(
  sessions: TutoringSession[],
  { search = '', category = 'All' }: SessionFilterOptions,
): TutoringSession[] {
  const query = search.trim().toLowerCase();
  return sessions.filter((session) => {
    const matchesCategory = category === 'All' || session.category === category;
    if (!matchesCategory) return false;
    if (!query) return true;
    return (
      session.subject.toLowerCase().includes(query) ||
      session.title.toLowerCase().includes(query) ||
      session.tutor_name.toLowerCase().includes(query)
    );
  });
}
