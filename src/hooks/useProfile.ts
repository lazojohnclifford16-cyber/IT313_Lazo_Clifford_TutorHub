import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getProfile, updateProfile } from '../services/profileService';
import type { ProfileUpdateInput } from '../types';

export const profileKeys = {
  byUser: (userId: string) => ['profile', userId] as const,
};

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: profileKeys.byUser(userId ?? 'anonymous'),
    queryFn: () => getProfile(userId as string),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
}

export function useUpdateProfile(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfileUpdateInput) => updateProfile(userId as string, patch),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileKeys.byUser(profile.id), profile);
      queryClient.invalidateQueries({ queryKey: profileKeys.byUser(profile.id) });
    },
  });
}
