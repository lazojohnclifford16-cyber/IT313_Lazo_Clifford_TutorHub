import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSampleSessions } from '../data/sampleSessions';
import type {
  AuthUser,
  Booking,
  CreateBookingInput,
  Profile,
  ProfileUpdateInput,
  RegisterInput,
  TutoringSession,
} from '../types';
import { findScheduleConflict, isSessionFull } from '../utils/scheduleConflict';
import { ServiceError } from './errors';

/**
 * LOCAL DEMO STORE (used only when Supabase credentials are missing).
 * Data lives in AsyncStorage on this device. It exists so the app can be
 * demonstrated and tested offline; it is NOT a secure production backend.
 */

const KEYS = {
  users: 'tutorhub:demo:users',
  currentUser: 'tutorhub:demo:currentUser',
  sessions: 'tutorhub:demo:sessions',
  bookings: 'tutorhub:demo:bookings',
} as const;

export interface DemoUserRecord extends Profile {
  passwordHash: string;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

/** Simple non-cryptographic hash. Demo mode only. */
export function hashPassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i += 1) {
    hash = (hash * 33) ^ password.charCodeAt(i);
  }
  return `demo-${(hash >>> 0).toString(16)}`;
}

function stripPassword(user: DemoUserRecord): Profile {
  const { passwordHash: _passwordHash, ...profile } = user;
  return profile;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function getUsers(): Promise<DemoUserRecord[]> {
  return readJson<DemoUserRecord[]>(KEYS.users, []);
}

async function saveUsers(users: DemoUserRecord[]): Promise<void> {
  await writeJson(KEYS.users, users);
}

export async function getDemoSessions(): Promise<TutoringSession[]> {
  const stored = await readJson<TutoringSession[]>(KEYS.sessions, []);
  const now = Date.now();
  const hasUpcoming =
    stored.length === 8 && stored.some((session) => new Date(session.schedule_end).getTime() > now);
  if (hasUpcoming) {
    return stored;
  }

  // First launch, or every sample session is already in the past: refresh the schedule.
  const fresh = createSampleSessions();
  await writeJson(KEYS.sessions, fresh);
  return fresh;
}

async function saveDemoSessions(sessions: TutoringSession[]): Promise<void> {
  await writeJson(KEYS.sessions, sessions);
}

async function getAllDemoBookings(): Promise<Booking[]> {
  return readJson<Booking[]>(KEYS.bookings, []);
}

async function saveDemoBookings(bookings: Booking[]): Promise<void> {
  await writeJson(KEYS.bookings, bookings);
}

async function getDemoUsers(): Promise<DemoUserRecord[]> {
  return getUsers();
}

// ---------- Auth ----------

export async function demoSignUp(input: RegisterInput): Promise<AuthUser> {
  const users = await getUsers();
  const email = input.email.trim().toLowerCase();
  if (users.some((user) => user.email.toLowerCase() === email)) {
    throw new ServiceError('EMAIL_EXISTS', 'An account with this email already exists.');
  }

  const now = new Date().toISOString();
  const user: DemoUserRecord = {
    id: makeId('demo-user'),
    email,
    full_name: input.fullName.trim(),
    student_number: input.studentNumber.trim(),
    program: input.program.trim(),
    year_level: input.yearLevel,
    avatar_url: null,
    created_at: now,
    updated_at: now,
    passwordHash: hashPassword(input.password),
  };

  await saveUsers([...users, user]);
  await writeJson(KEYS.currentUser, { id: user.id, email: user.email });
  return { id: user.id, email: user.email };
}

export async function demoSignIn(emailInput: string, password: string): Promise<AuthUser> {
  const email = emailInput.trim().toLowerCase();
  const users = await getUsers();
  const user = users.find((item) => item.email.toLowerCase() === email);
  if (!user || user.passwordHash !== hashPassword(password)) {
    throw new ServiceError('INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  await writeJson(KEYS.currentUser, { id: user.id, email: user.email });
  return { id: user.id, email: user.email };
}

export async function demoSignOut(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.currentUser);
}

export async function demoGetCurrentUser(): Promise<AuthUser | null> {
  const stored = await readJson<AuthUser | null>(KEYS.currentUser, null);
  if (!stored) return null;
  const users = await getUsers();
  const user = users.find((item) => item.id === stored.id);
  if (!user) {
    await AsyncStorage.removeItem(KEYS.currentUser);
    return null;
  }
  return { id: user.id, email: user.email };
}

// ---------- Profile ----------

export async function demoGetProfile(userId: string): Promise<Profile> {
  const users = await getDemoUsers();
  const user = users.find((item) => item.id === userId);
  if (!user) throw new ServiceError('NOT_FOUND', 'Profile not found.');
  return stripPassword(user);
}

export async function demoUpdateProfile(
  userId: string,
  patch: ProfileUpdateInput,
): Promise<Profile> {
  const users = await getUsers();
  const index = users.findIndex((item) => item.id === userId);
  if (index === -1) throw new ServiceError('NOT_FOUND', 'Profile not found.');

  const updated: DemoUserRecord = {
    ...users[index],
    ...patch,
    updated_at: new Date().toISOString(),
  };
  const next = [...users];
  next[index] = updated;
  await saveUsers(next);
  return stripPassword(updated);
}

// ---------- Bookings ----------

function attachSessions(bookings: Booking[], sessions: TutoringSession[]): Booking[] {
  return bookings.map((booking) => ({
    ...booking,
    session: sessions.find((session) => session.id === booking.session_id) ?? null,
  }));
}

export async function demoListBookings(userId: string): Promise<Booking[]> {
  const [bookings, sessions] = await Promise.all([getAllDemoBookings(), getDemoSessions()]);
  return attachSessions(
    bookings.filter((booking) => booking.user_id === userId),
    sessions,
  ).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function demoCreateBooking(input: CreateBookingInput): Promise<Booking> {
  const [bookings, sessions] = await Promise.all([getAllDemoBookings(), getDemoSessions()]);
  const attached = attachSessions(bookings, sessions);

  const duplicate = attached.find(
    (booking) =>
      booking.user_id === input.userId &&
      booking.session_id === input.session.id &&
      booking.status === 'confirmed',
  );
  if (duplicate) {
    throw new ServiceError('DUPLICATE_BOOKING', 'You already have a confirmed booking for this session.');
  }

  const userBookings = attached.filter((booking) => booking.user_id === input.userId);
  const conflict = findScheduleConflict(input.session, userBookings);
  if (conflict) {
    throw new ServiceError(
      'SCHEDULE_CONFLICT',
      `This session overlaps with your booking for "${conflict.sessionTitle}".`,
    );
  }

  const sessionIndex = sessions.findIndex((session) => session.id === input.session.id);
  if (sessionIndex === -1) {
    throw new ServiceError('NOT_FOUND', 'This tutoring session no longer exists.');
  }
  const session = sessions[sessionIndex];
  if (session.enrolled >= session.capacity) {
    throw new ServiceError('SESSION_FULL', 'This session is already full.');
  }
  if (isSessionFull(session)) {
    throw new ServiceError('SESSION_FULL', 'This session is already full.');
  }

  const now = new Date().toISOString();
  const booking: Booking = {
    id: makeId('demo-booking'),
    user_id: input.userId,
    session_id: session.id,
    student_number: input.studentNumber.trim(),
    topic: input.topic.trim(),
    status: 'confirmed',
    checked_in_at: null,
    created_at: now,
    updated_at: now,
  };

  const updatedSession: TutoringSession = { ...session, enrolled: session.enrolled + 1 };
  const nextSessions = [...sessions];
  nextSessions[sessionIndex] = updatedSession;

  await saveDemoSessions(nextSessions);
  await saveDemoBookings([...bookings, booking]);
  return { ...booking, session: updatedSession };
}

export async function demoCancelBooking(bookingId: string, userId: string): Promise<Booking> {
  const [bookings, sessions] = await Promise.all([getAllDemoBookings(), getDemoSessions()]);
  const index = bookings.findIndex(
    (booking) => booking.id === bookingId && booking.user_id === userId,
  );
  if (index === -1) throw new ServiceError('NOT_FOUND', 'Booking not found.');
  if (bookings[index].status !== 'confirmed') {
    throw new ServiceError('INVALID_STATUS', 'Only confirmed bookings can be cancelled.');
  }

  const updated: Booking = {
    ...bookings[index],
    status: 'cancelled',
    updated_at: new Date().toISOString(),
  };
  const nextBookings = [...bookings];
  nextBookings[index] = updated;

  const sessionIndex = sessions.findIndex((session) => session.id === updated.session_id);
  let nextSessions = sessions;
  if (sessionIndex !== -1) {
    nextSessions = [...sessions];
    nextSessions[sessionIndex] = {
      ...sessions[sessionIndex],
      enrolled: Math.max(sessions[sessionIndex].enrolled - 1, 0),
    };
    await saveDemoSessions(nextSessions);
  }

  await saveDemoBookings(nextBookings);
  return { ...updated, session: nextSessions.find((s) => s.id === updated.session_id) ?? null };
}

export async function demoCheckInBooking(bookingId: string, userId: string): Promise<Booking> {
  const [bookings, sessions] = await Promise.all([getAllDemoBookings(), getDemoSessions()]);
  const index = bookings.findIndex(
    (booking) => booking.id === bookingId && booking.user_id === userId,
  );
  if (index === -1) throw new ServiceError('NOT_FOUND', 'Booking not found.');

  const booking = bookings[index];
  if (booking.status !== 'confirmed') {
    throw new ServiceError('INVALID_STATUS', 'Only confirmed bookings can be checked in.');
  }
  const session = sessions.find((item) => item.id === booking.session_id);
  if (session && new Date(session.schedule_end).getTime() < Date.now()) {
    throw new ServiceError('SESSION_ENDED', 'This session has already ended.');
  }

  const now = new Date().toISOString();
  const updated: Booking = {
    ...booking,
    checked_in_at: booking.checked_in_at ?? now,
    updated_at: now,
  };
  const nextBookings = [...bookings];
  nextBookings[index] = updated;
  await saveDemoBookings(nextBookings);
  return { ...updated, session: session ?? null };
}
