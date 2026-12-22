import type { Booking, CreateBookingInput, TutoringSession } from '../types';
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

/**
 * Converts errors raised by the PostgreSQL booking functions into friendly
 * ServiceError objects. The SQL functions raise messages like
 * "DUPLICATE_BOOKING: ..." so the app can show the right message.
 */
function mapBookingRpcError(message: string): ServiceError {
  if (message.includes('DUPLICATE_BOOKING')) {
    return new ServiceError(
      'DUPLICATE_BOOKING',
      'You already have a confirmed booking for this session.',
    );
  }
  if (message.includes('SCHEDULE_CONFLICT')) {
    const title = /for "([^"]+)"/.exec(message)?.[1];
    return new ServiceError(
      'SCHEDULE_CONFLICT',
      title
        ? `This session overlaps with your booking for "${title}".`
        : 'This session overlaps with another confirmed booking of yours.',
    );
  }
  if (message.includes('SESSION_FULL')) {
    return new ServiceError('SESSION_FULL', 'This session is already full.');
  }
  if (message.includes('SESSION_ENDED')) {
    return new ServiceError('SESSION_ENDED', 'This session has already ended.');
  }
  if (message.includes('SESSION_NOT_FOUND')) {
    return new ServiceError('NOT_FOUND', 'This tutoring session no longer exists.');
  }
  if (message.includes('TOO_FAR')) {
    const detail = message.split('TOO_FAR:')[1]?.trim();
    return new ServiceError(
      'TOO_FAR',
      detail || 'You must be within 200 m of the tutoring room to check in.',
    );
  }
  if (message.includes('INVALID_STATUS')) {
    return new ServiceError(
      'INVALID_STATUS',
      'Check-in is only available for confirmed bookings.',
    );
  }
  if (message.includes('NOT_AUTHENTICATED')) {
    return new ServiceError('NOT_AUTHENTICATED', 'Please log in again.');
  }
  if (message.includes('VALIDATION')) {
    return new ServiceError('VALIDATION', message.split('VALIDATION:')[1]?.trim() ?? message);
  }
  return new ServiceError('UNKNOWN', message);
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

/**
 * Creates a booking through the `book_session` PostgreSQL function. The
 * function locks the session row and checks duplicate bookings, schedule
 * conflicts, session end time and seat availability in one transaction, so
 * two students cannot take the same last seat.
 */
export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  if (!supabase) {
    return demoCreateBooking(input);
  }

  const { data: rpcData, error } = await supabase.rpc('book_session', {
    p_session_id: input.session.id,
    p_student_id: input.studentNumber.trim(),
    p_topic: input.topic.trim(),
  });

  if (error) throw mapBookingRpcError(error.message);

  const created = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as { id?: string } | null;
  if (!created?.id) {
    throw new ServiceError('UNKNOWN', 'The booking was not confirmed by the server.');
  }

  const { data, error: fetchError } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('id', created.id)
    .single();

  if (fetchError || !data) {
    throw new ServiceError('UNKNOWN', 'Booking saved, but it could not be loaded. Refresh My Bookings.');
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

export interface CheckInInput {
  bookingId: string;
  userId: string;
  latitude: number;
  longitude: number;
}

/**
 * Checks the student in through the `check_in_booking` PostgreSQL function.
 * The database verifies the 200 m radius and records checked_in_at. Success
 * is reported only after the database returns the updated booking.
 */
export async function checkInBooking(input: CheckInInput): Promise<Booking> {
  if (!supabase) {
    return demoCheckInBooking(input.bookingId, input.userId);
  }

  const { data: rpcData, error } = await supabase.rpc('check_in_booking', {
    p_booking_id: input.bookingId,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
  });

  if (error) throw mapBookingRpcError(error.message);

  const updated = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as { id?: string } | null;
  if (!updated?.id) {
    throw new ServiceError('UNKNOWN', 'Check-in was not confirmed by the server.');
  }

  const { data, error: fetchError } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('id', updated.id)
    .single();

  if (fetchError || !data) {
    throw new ServiceError('UNKNOWN', 'Check-in saved, but it could not be loaded. Refresh the session.');
  }
  return mapBookingRow(data as Record<string, unknown>);
}
