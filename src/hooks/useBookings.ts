import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelBooking,
  checkInBooking,
  createBooking,
  listBookings,
  type CheckInInput,
} from '../services/bookingService';
import type { Booking, CreateBookingInput } from '../types';
import { sessionKeys } from './useSessions';

export const bookingKeys = {
  all: ['bookings'] as const,
  byUser: (userId: string) => ['bookings', userId] as const,
};

/** Loads the signed-in student's bookings (with their joined session). */
export function useBookings(userId: string | undefined) {
  return useQuery({
    queryKey: bookingKeys.byUser(userId ?? 'anonymous'),
    queryFn: () => listBookings(userId as string),
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}

/**
 * Creates a booking, then refreshes bookings and sessions so "My Bookings",
 * seat counts and session details update automatically everywhere.
 */
export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBookingInput) => createBooking(input),
    onSuccess: (booking) => {
      queryClient.setQueryData<Booking[]>(bookingKeys.byUser(booking.user_id), (old) =>
        old ? [booking, ...old] : [booking],
      );
      queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, userId }: { bookingId: string; userId: string }) =>
      cancelBooking(bookingId, userId),
    onSuccess: (booking) => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: bookingKeys.byUser(booking.user_id) });
    },
  });
}

export function useCheckInBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckInInput) => checkInBooking(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    },
  });
}
