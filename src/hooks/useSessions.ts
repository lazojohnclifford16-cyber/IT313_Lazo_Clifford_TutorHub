import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSessionById, listSessions } from '../services/sessionService';
import type { TutoringSession } from '../types';

export const sessionKeys = {
  all: ['sessions'] as const,
  detail: (sessionId: string) => ['sessions', sessionId] as const,
};

/** Loads all tutoring sessions (cached for one minute, refetched on focus/retry). */
export function useSessions() {
  return useQuery({
    queryKey: sessionKeys.all,
    queryFn: listSessions,
    staleTime: 60_000,
  });
}

/** Loads one session. Uses the list cache as instant placeholder data when available. */
export function useSessionDetails(sessionId: string) {
  const queryClient = useQueryClient();
  const cached = queryClient
    .getQueryData<TutoringSession[]>(sessionKeys.all)
    ?.find((session) => session.id === sessionId);

  return useQuery({
    queryKey: sessionKeys.detail(sessionId),
    queryFn: () => getSessionById(sessionId),
    initialData: cached,
    enabled: Boolean(sessionId),
    staleTime: 30_000,
  });
}

/** Short alias kept for existing screens. */
export const useSession = useSessionDetails;
