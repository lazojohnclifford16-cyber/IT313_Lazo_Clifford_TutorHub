const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('../supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  },
  isSupabaseConfigured: true,
}));

import { checkInBooking, createBooking } from '../bookingService';
import { ServiceError } from '../errors';
import type { TutoringSession } from '../../types';

const session = {
  id: '11111111-1111-4111-8111-111111111101',
  title: 'Calculus I',
} as TutoringSession;

const bookingRow = {
  id: 'booking-1',
  user_id: 'user-1',
  session_id: session.id,
  student_id: '2024-00123',
  topic: 'Derivatives',
  status: 'confirmed',
  checked_in_at: null,
  created_at: '2026-12-20T00:00:00.000Z',
  updated_at: '2026-12-20T00:00:00.000Z',
  session,
};

function mockJoinedBooking(row: unknown) {
  const single = jest.fn(async () => ({ data: row, error: null }));
  const eq = jest.fn(() => ({ single }));
  const select = jest.fn(() => ({ eq }));
  mockFrom.mockReturnValue({ select });
}

describe('bookingService with Supabase', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockFrom.mockReset();
  });

  it('creates a booking through the book_session RPC and returns the joined row', async () => {
    mockRpc.mockResolvedValue({ data: { id: 'booking-1' }, error: null });
    mockJoinedBooking(bookingRow);

    const booking = await createBooking({
      userId: 'user-1',
      session,
      studentNumber: ' 2024-00123 ',
      topic: ' Derivatives ',
    });

    expect(mockRpc).toHaveBeenCalledWith('book_session', {
      p_session_id: session.id,
      p_student_id: '2024-00123',
      p_topic: 'Derivatives',
    });
    expect(booking.id).toBe('booking-1');
    expect(booking.session?.title).toBe('Calculus I');
  });

  it('maps a duplicate booking error from the database', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'DUPLICATE_BOOKING: you already have a confirmed booking' },
    });

    await expect(
      createBooking({ userId: 'user-1', session, studentNumber: '2024-00123', topic: 'Derivatives' }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_BOOKING' });
  });

  it('maps a schedule conflict error and keeps the conflicting title', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'SCHEDULE_CONFLICT: this session overlaps with your booking for "Statics"' },
    });

    await expect(
      createBooking({ userId: 'user-1', session, studentNumber: '2024-00123', topic: 'Derivatives' }),
    ).rejects.toThrow('This session overlaps with your booking for "Statics".');
  });

  it('maps a full session error', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'SESSION_FULL: this session is already full' },
    });

    const error = await createBooking({
      userId: 'user-1',
      session,
      studentNumber: '2024-00123',
      topic: 'Derivatives',
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).code).toBe('SESSION_FULL');
  });

  it('sends coordinates to check_in_booking and reports server confirmation', async () => {
    const checkedInRow = { ...bookingRow, checked_in_at: '2026-12-23T10:00:00.000Z' };
    mockRpc.mockResolvedValue({ data: { id: 'booking-1' }, error: null });
    mockJoinedBooking(checkedInRow);

    const booking = await checkInBooking({
      bookingId: 'booking-1',
      userId: 'user-1',
      latitude: 14.5999,
      longitude: 120.9849,
    });

    expect(mockRpc).toHaveBeenCalledWith('check_in_booking', {
      p_booking_id: 'booking-1',
      p_latitude: 14.5999,
      p_longitude: 120.9849,
    });
    expect(booking.checked_in_at).toBe('2026-12-23T10:00:00.000Z');
  });

  it('surfaces the server TOO_FAR message when check-in is outside 200 m', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'TOO_FAR: You are 1500 m away from the tutoring room. You must be within 200 m to check in.' },
    });

    await expect(
      checkInBooking({ bookingId: 'booking-1', userId: 'user-1', latitude: 14.7, longitude: 121.0 }),
    ).rejects.toThrow('You are 1500 m away from the tutoring room.');
  });
});
