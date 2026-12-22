export const SESSION_CATEGORIES = [
  'Mathematics',
  'Science',
  'Programming',
  'Language',
  'Business',
  'Engineering',
  'Humanities',
] as const;

export type SessionCategory = (typeof SESSION_CATEGORIES)[number];

export type AllCategory = 'All' | SessionCategory;

export interface TutoringSession {
  id: string;
  title: string;
  subject: string;
  category: SessionCategory;
  description: string;
  tutor_id: string | null;
  tutor_name: string;
  tutor_email: string | null;
  tutor_department: string | null;
  tutor_rating: number;
  schedule_start: string;
  schedule_end: string;
  location: string;
  room: string;
  latitude: number;
  longitude: number;
  capacity: number;
  enrolled: number;
  /** Seats left (capacity - enrolled). Computed by the database. */
  available_slots?: number;
  created_at: string;
}

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  user_id: string;
  session_id: string;
  /** School-issued student ID number typed by the student in the booking form. */
  student_id: string;
  topic: string;
  status: BookingStatus;
  checked_in_at: string | null;
  created_at: string;
  updated_at: string;
  /** Joined tutoring session (present when loaded with its session). */
  session?: TutoringSession | null;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  student_id: string;
  course: string;
  year_level: number;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  studentNumber: string;
  program: string;
  yearLevel: number;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateBookingInput {
  userId: string;
  session: TutoringSession;
  studentNumber: string;
  topic: string;
}

export interface ProfileUpdateInput {
  full_name: string;
  student_id: string;
  course: string;
  year_level: number;
  avatar_url: string | null;
}
