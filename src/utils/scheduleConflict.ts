import type { Booking, TutoringSession } from '../types';

export interface TimeSlot {
  start: string;
  end: string;
}

/**
 * Two time ranges overlap when each one starts before the other ends.
 * Touching ranges (one ends exactly when the other starts) do NOT conflict.
 */
export function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();

  if ([aStart, aEnd, bStart, bEnd].some(Number.isNaN)) {
    return false;
  }
  if (aEnd <= aStart || bEnd <= bStart) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

export interface ConflictResult {
  bookingId: string;
  sessionId: string;
  sessionTitle: string;
  scheduleStart: string;
  scheduleEnd: string;
}

/**
 * Checks if a target session conflicts with any confirmed booking.
 * Cancelled bookings never cause a conflict.
 */
export function findScheduleConflict(
  target: Pick<TutoringSession, 'id' | 'schedule_start' | 'schedule_end'>,
  bookings: Booking[],
): ConflictResult | null {
  for (const booking of bookings) {
    if (booking.status !== 'confirmed') continue;
    if (booking.session_id === target.id) continue;
    const session = booking.session;
    if (!session) continue;

    if (
      intervalsOverlap(
        target.schedule_start,
        target.schedule_end,
        session.schedule_start,
        session.schedule_end,
      )
    ) {
      return {
        bookingId: booking.id,
        sessionId: session.id,
        sessionTitle: session.title,
        scheduleStart: session.schedule_start,
        scheduleEnd: session.schedule_end,
      };
    }
  }
  return null;
}

/** Returns the active (confirmed) booking for a session, if one exists. */
export function findActiveBooking(
  bookings: Booking[],
  sessionId: string,
): Booking | undefined {
  return bookings.find(
    (booking) => booking.session_id === sessionId && booking.status === 'confirmed',
  );
}

export function seatsLeft(session: Pick<TutoringSession, 'capacity' | 'enrolled'>): number {
  return Math.max(session.capacity - session.enrolled, 0);
}

export function isSessionFull(session: Pick<TutoringSession, 'capacity' | 'enrolled'>): boolean {
  return seatsLeft(session) <= 0;
}
