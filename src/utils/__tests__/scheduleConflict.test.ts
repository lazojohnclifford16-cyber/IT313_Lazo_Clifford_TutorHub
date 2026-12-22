import type { Booking, TutoringSession } from '../../types';
import {
  findActiveBooking,
  findScheduleConflict,
  intervalsOverlap,
  isSessionFull,
  seatsLeft,
} from '../scheduleConflict';

function makeSession(overrides: Partial<TutoringSession> = {}): TutoringSession {
  return {
    id: 'session-1',
    title: 'Calculus I',
    subject: 'Calculus',
    category: 'Mathematics',
    description: 'Sample',
    tutor_id: null,
    tutor_name: 'Miguel Santos',
    tutor_email: 'miguel.santos@university.edu',
    tutor_department: 'BS Applied Mathematics',
    tutor_rating: 4.9,
    schedule_start: '2026-12-23T10:00:00.000Z',
    schedule_end: '2026-12-23T11:30:00.000Z',
    location: 'Main Library',
    room: 'Study Room 2A',
    latitude: 14.5999,
    longitude: 120.9849,
    capacity: 12,
    enrolled: 6,
    created_at: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

function makeBooking(session: TutoringSession, overrides: Partial<Booking> = {}): Booking {
  return {
    id: `booking-${session.id}`,
    user_id: 'user-1',
    session_id: session.id,
    student_id: '2024-00123',
    topic: 'Derivatives',
    status: 'confirmed',
    checked_in_at: null,
    created_at: '2026-12-20T00:00:00.000Z',
    updated_at: '2026-12-20T00:00:00.000Z',
    session,
    ...overrides,
  };
}

describe('intervalsOverlap', () => {
  it('detects overlapping ranges', () => {
    expect(
      intervalsOverlap(
        '2026-12-23T10:00:00.000Z',
        '2026-12-23T11:30:00.000Z',
        '2026-12-23T11:00:00.000Z',
        '2026-12-23T12:00:00.000Z',
      ),
    ).toBe(true);
  });

  it('treats touching ranges as not overlapping', () => {
    expect(
      intervalsOverlap(
        '2026-12-23T10:00:00.000Z',
        '2026-12-23T11:00:00.000Z',
        '2026-12-23T11:00:00.000Z',
        '2026-12-23T12:00:00.000Z',
      ),
    ).toBe(false);
  });

  it('does not flag sessions on different days', () => {
    expect(
      intervalsOverlap(
        '2026-12-23T10:00:00.000Z',
        '2026-12-23T11:00:00.000Z',
        '2026-12-24T10:00:00.000Z',
        '2026-12-24T11:00:00.000Z',
      ),
    ).toBe(false);
  });

  it('returns false for invalid dates', () => {
    expect(intervalsOverlap('not-a-date', 'x', '2026-12-23T10:00:00.000Z', '2026-12-23T11:00:00.000Z')).toBe(false);
  });
});

describe('findScheduleConflict', () => {
  it('returns the conflicting booking when sessions overlap', () => {
    const booked = makeSession({ id: 'session-a', title: 'Statics' });
    const target = makeSession({
      id: 'session-b',
      schedule_start: '2026-12-23T11:00:00.000Z',
      schedule_end: '2026-12-23T12:00:00.000Z',
    });
    const conflict = findScheduleConflict(target, [makeBooking(booked)]);
    expect(conflict).not.toBeNull();
    expect(conflict?.sessionTitle).toBe('Statics');
  });

  it('returns null when sessions do not overlap', () => {
    const booked = makeSession({
      id: 'session-a',
      schedule_start: '2026-12-23T08:00:00.000Z',
      schedule_end: '2026-12-23T09:00:00.000Z',
    });
    const target = makeSession({ id: 'session-b' });
    expect(findScheduleConflict(target, [makeBooking(booked)])).toBeNull();
  });

  it('ignores cancelled bookings', () => {
    const booked = makeSession({ id: 'session-a' });
    const target = makeSession({
      id: 'session-b',
      schedule_start: '2026-12-23T10:30:00.000Z',
      schedule_end: '2026-12-23T11:00:00.000Z',
    });
    const cancelled = makeBooking(booked, { status: 'cancelled' });
    expect(findScheduleConflict(target, [cancelled])).toBeNull();
  });

  it('ignores the same session as the target (duplicate check is separate)', () => {
    const session = makeSession();
    expect(findScheduleConflict(session, [makeBooking(session)])).toBeNull();
  });
});

describe('findActiveBooking', () => {
  it('finds a confirmed booking for a session', () => {
    const session = makeSession();
    const booking = makeBooking(session);
    expect(findActiveBooking([booking], session.id)?.id).toBe(booking.id);
  });

  it('does not return cancelled bookings', () => {
    const session = makeSession();
    const booking = makeBooking(session, { status: 'cancelled' });
    expect(findActiveBooking([booking], session.id)).toBeUndefined();
  });
});

describe('seat helpers', () => {
  it('calculates remaining seats', () => {
    expect(seatsLeft({ capacity: 12, enrolled: 5 })).toBe(7);
  });

  it('never returns negative seats', () => {
    expect(seatsLeft({ capacity: 12, enrolled: 15 })).toBe(0);
  });

  it('reports a full session', () => {
    expect(isSessionFull({ capacity: 10, enrolled: 10 })).toBe(true);
    expect(isSessionFull({ capacity: 10, enrolled: 9 })).toBe(false);
  });
});
