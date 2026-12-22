import type { Booking, CreateBookingInput, TutoringSession } from '../types';
import { findScheduleConflict } from '../utils/scheduleConflict';
import { ServiceError } from './errors';
import {
  demoCancelBooking,
  demoCheckInBooking,
  demoCreateBooking,
  demoListBookings,
} from './localStore';
import { supabase } from './supabase';

const BOOKING_SELECT = '*, session:tutoring_sessions(*)';

function mapBookingRow(row: Record<string, unknown>): Booking {
  const session = row.session;
  return {
    ...(row as unknown as Booking),
    session: session && typeof session === 'object' ? (session as TutoringSession) : null,
  };
}

export async function listBookings(userId: string): Promise<Booking[]> {
  if (!supabase) {
    return demoListBookings(userId);
  }

  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new ServiceError('UNKNOWN', error.message);
  return (data ?? []).map((row) => mapBookingRow(row as Record<string, unknown>));
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  if (!supabase) {
    return demoCreateBooking(input);
  }

  // Re-read the session so capacity checks use the latest values from the database.
  const { data: sessionData, error: sessionError } = await supabase
    .from('tutoring_sessions')
    .select('*')
    .eq('id', input.session.id)
    .single();

  if (sessionError || !sessionData) {
    throw new ServiceError('NOT_FOUND', 'This tutoring session no longer exists.');
  }
  const session = sessionData as TutoringSession;

  const existing = await listBookings(input.userId);
  const duplicate = existing.find(
    (booking) => booking.session_id === session.id && booking.status === 'confirmed',
  );
  if (duplicate) {
    throw new ServiceError('DUPLICATE_BOOKING', 'You already have a confirmed booking for this session.');
  }

  const conflict = findScheduleConflict(session, existing);
  if (conflict) {
    throw new ServiceError(
      'SCHEDULE_CONFLICT',
      `This session overlaps with your booking for "${conflict.sessionTitle}".`,
    );
  }

  if (session.enrolled >= session.capacity) {
    throw new ServiceError('SESSION_FULL', 'This session is already full.');
  }

  const { data, error } = await supabase
    .from('bookings')
    .insert({
      user_id: input.userId,
      session_id: session.id,
      student_number: input.studentNumber.trim(),
      topic: input.topic.trim(),
      status: 'confirmed',
    })
    .select(BOOKING_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ServiceError('DUPLICATE_BOOKING', 'You already have a confirmed booking for this session.');
    }
    throw new ServiceError('UNKNOWN', error.message);
  }
  return mapBookingRow(data as Record<string, unknown>);
}

export async function cancelBooking(bookingId: string, userId: string): Promise<Booking> {
  if (!supabase) {
    return demoCancelBooking(bookingId, userId);
  }

  const { data, error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('user_id', userId)
    .eq('status', 'confirmed')
    .select(BOOKING_SELECT)
    .single();

  if (error || !data) {
    throw new ServiceError('NOT_FOUND', 'This booking could not be cancelled. It may already be cancelled.');
  }
  return mapBookingRow(data as Record<string, unknown>);
}

export async function checkInBooking(bookingId: string, userId: string): Promise<Booking> {
  if (!supabase) {
    return demoCheckInBooking(bookingId, userId);
  }

  const { data, error } = await supabase
    .from('bookings')
    .update({ checked_in_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('user_id', userId)
    .eq('status', 'confirmed')
    .select(BOOKING_SELECT)
    .single();

  if (error || !data) {
    throw new ServiceError('INVALID_STATUS', 'Check-in is only available for confirmed bookings.');
  }
  return mapBookingRow(data as Record<string, unknown>);
}
