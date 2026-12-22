import type { SessionCategory, TutoringSession } from '../types';

/**
 * Eight sample tutoring sessions shown on first launch.
 * Schedule times are generated relative to "today" so they are always upcoming.
 * Coordinates point to rooms around a sample campus (Manila area).
 */

const CAMPUS_CENTER = { lat: 14.5995, lng: 120.9842 };

function at(daysFromToday: number, hour: number, minute = 0): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(hour, minute, 0, 0);
  return date;
}

interface SampleSeed {
  id: string;
  title: string;
  subject: string;
  category: SessionCategory;
  description: string;
  tutorName: string;
  tutorDepartment: string;
  tutorRating: number;
  day: number;
  startHour: number;
  durationMinutes: number;
  locationName: string;
  room: string;
  latOffset: number;
  lngOffset: number;
  capacity: number;
  enrolled: number;
}

const SEEDS: SampleSeed[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    title: 'Calculus I: Limits and Derivatives',
    subject: 'Calculus',
    category: 'Mathematics',
    description:
      'Work through limits, continuity and the definition of a derivative with guided practice problems. Bring your problem sets and questions from lecture.',
    tutorName: 'Miguel Santos',
    tutorDepartment: 'BS Applied Mathematics',
    tutorRating: 4.9,
    day: 1,
    startHour: 10,
    durationMinutes: 90,
    locationName: 'Main Library',
    room: 'Study Room 2A',
    latOffset: 0.0004,
    lngOffset: 0.0007,
    capacity: 12,
    enrolled: 6,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    title: 'General Chemistry: Stoichiometry Drills',
    subject: 'Chemistry',
    category: 'Science',
    description:
      'Practice mole conversions, limiting reagents and reaction yields. We will solve past quiz items together and review common mistakes.',
    tutorName: 'Alyssa Reyes',
    tutorDepartment: 'BS Chemistry',
    tutorRating: 4.8,
    day: 1,
    startHour: 14,
    durationMinutes: 120,
    locationName: 'Science Building',
    room: 'Room 204',
    latOffset: -0.0006,
    lngOffset: 0.0011,
    capacity: 10,
    enrolled: 7,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    title: 'Data Structures: Arrays, Linked Lists and Stacks',
    subject: 'Data Structures',
    category: 'Programming',
    description:
      'Hands-on session on linear data structures. We will trace operations, analyze time complexity and write clean C++ or Java implementations.',
    tutorName: 'Joshua Cruz',
    tutorDepartment: 'BS Computer Science',
    tutorRating: 5.0,
    day: 2,
    startHour: 9,
    durationMinutes: 120,
    locationName: 'Engineering Hall',
    room: 'Computer Lab 3',
    latOffset: 0.0009,
    lngOffset: -0.0009,
    capacity: 15,
    enrolled: 9,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    title: 'English Academic Writing: Essays and Citations',
    subject: 'Academic Writing',
    category: 'Language',
    description:
      'Improve thesis statements, paragraph structure and APA citations. You may bring a draft for peer review during the session.',
    tutorName: 'Sophia Dela Cruz',
    tutorDepartment: 'BA English Language Studies',
    tutorRating: 4.7,
    day: 2,
    startHour: 15,
    durationMinutes: 60,
    locationName: 'Student Center',
    room: 'Discussion Room 1',
    latOffset: -0.0002,
    lngOffset: -0.0007,
    capacity: 8,
    enrolled: 4,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    title: 'Financial Accounting: Journal Entries and T-Accounts',
    subject: 'Accounting',
    category: 'Business',
    description:
      'Review the accounting cycle from journal entries to trial balance. We will work on a full practice set step by step.',
    tutorName: 'Andrea Lim',
    tutorDepartment: 'BS Accountancy',
    tutorRating: 4.8,
    day: 3,
    startHour: 11,
    durationMinutes: 90,
    locationName: 'Business School',
    room: 'Room 305',
    latOffset: 0.0012,
    lngOffset: 0.0003,
    capacity: 14,
    enrolled: 8,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    title: 'Statics: Free Body Diagrams and Equilibrium',
    subject: 'Statics',
    category: 'Engineering',
    description:
      'Learn how to draw accurate free body diagrams and solve equilibrium problems for beams and trusses. Problem-solving focused.',
    tutorName: 'Rafael Mendoza',
    tutorDepartment: 'BS Civil Engineering',
    tutorRating: 4.6,
    day: 3,
    startHour: 16,
    durationMinutes: 90,
    locationName: 'Engineering Hall',
    room: 'Room 108',
    latOffset: 0.0009,
    lngOffset: -0.0009,
    capacity: 12,
    enrolled: 10,
  },
  {
    id: '11111111-1111-4111-8111-111111111107',
    title: 'Philippine History: Primary Source Analysis',
    subject: 'History',
    category: 'Humanities',
    description:
      'Read and analyze primary sources from key periods in Philippine history. We will practice building arguments for essay exams.',
    tutorName: 'Patricia Gomez',
    tutorDepartment: 'AB History',
    tutorRating: 4.9,
    day: 4,
    startHour: 13,
    durationMinutes: 60,
    locationName: 'Main Library',
    room: 'Heritage Room',
    latOffset: 0.0004,
    lngOffset: 0.0007,
    capacity: 10,
    enrolled: 3,
  },
  {
    id: '11111111-1111-4111-8111-111111111108',
    title: 'Linear Algebra: Matrices and Determinants',
    subject: 'Linear Algebra',
    category: 'Mathematics',
    description:
      'Practice row reduction, matrix operations and determinants. Ideal preparation for exams and for engineering mathematics courses.',
    tutorName: 'Miguel Santos',
    tutorDepartment: 'BS Applied Mathematics',
    tutorRating: 4.9,
    day: 4,
    startHour: 16,
    durationMinutes: 90,
    locationName: 'Science Building',
    room: 'Room 110',
    latOffset: -0.0006,
    lngOffset: 0.0011,
    capacity: 12,
    enrolled: 5,
  },
];

export const SAMPLE_SESSION_IDS = SEEDS.map((seed) => seed.id);

export function createSampleSessions(): TutoringSession[] {
  const createdAt = new Date().toISOString();
  return SEEDS.map((seed) => {
    const start = at(seed.day, seed.startHour);
    const end = new Date(start.getTime() + seed.durationMinutes * 60_000);
    return {
      id: seed.id,
      title: seed.title,
      subject: seed.subject,
      category: seed.category,
      description: seed.description,
      tutor_id: null,
      tutor_name: seed.tutorName,
      tutor_email: `${seed.tutorName.toLowerCase().replace(/\s+/g, '.')}@university.edu`,
      tutor_department: seed.tutorDepartment,
      tutor_rating: seed.tutorRating,
      schedule_start: start.toISOString(),
      schedule_end: end.toISOString(),
      location: seed.locationName,
      room: seed.room,
      latitude: Number((CAMPUS_CENTER.lat + seed.latOffset).toFixed(6)),
      longitude: Number((CAMPUS_CENTER.lng + seed.lngOffset).toFixed(6)),
      capacity: seed.capacity,
      enrolled: seed.enrolled,
      available_slots: seed.capacity - seed.enrolled,
      created_at: createdAt,
    };
  });
}
