-- ============================================================================
-- TutorHub - Supabase PostgreSQL schema (IT313 Performance Innovative Task)
-- Run this complete file in Supabase Dashboard > SQL Editor.
-- It is safe to run more than once (idempotent).
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Private student profile. One row per auth user.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (char_length(trim(full_name)) >= 3),
  student_number text not null default '' check (char_length(student_number) <= 20),
  program text not null default '',
  year_level integer not null default 1 check (year_level between 1 and 6),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tutoring sessions (public catalog, readable by signed-in students).
create table if not exists public.tutoring_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  category text not null check (
    category in ('Mathematics', 'Science', 'Programming', 'Language', 'Business', 'Engineering', 'Humanities')
  ),
  description text not null default '',
  tutor_id uuid references public.profiles (id) on delete set null,
  tutor_name text not null,
  tutor_department text,
  tutor_rating numeric(2, 1) not null default 0 check (tutor_rating between 0 and 5),
  schedule_start timestamptz not null,
  schedule_end timestamptz not null,
  location_name text not null,
  room text not null,
  latitude double precision not null,
  longitude double precision not null,
  capacity integer not null check (capacity > 0),
  enrolled integer not null default 0 check (enrolled >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutoring_sessions_schedule_valid check (schedule_end > schedule_start),
  constraint tutoring_sessions_enrolled_within_capacity check (enrolled <= capacity)
);

-- Bookings made by students. Private to the student who created them.
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  session_id uuid not null references public.tutoring_sessions (id) on delete cascade,
  student_number text not null check (char_length(trim(student_number)) between 5 and 20),
  topic text not null check (char_length(trim(topic)) between 5 and 200),
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_sessions_schedule_start on public.tutoring_sessions (schedule_start);
create index if not exists idx_sessions_category on public.tutoring_sessions (category);
create index if not exists idx_bookings_user_id on public.bookings (user_id);
create index if not exists idx_bookings_session_id on public.bookings (session_id);
create index if not exists idx_bookings_status on public.bookings (status);

-- One active (confirmed) booking per student per session. Cancelled bookings
-- are excluded, so a student can book the same session again after cancelling.
create unique index if not exists uq_bookings_active_booking
  on public.bookings (user_id, session_id)
  where status = 'confirmed';

-- ============================================================================
-- 3. HELPER FUNCTIONS AND TRIGGERS
-- ============================================================================

-- Keeps updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_sessions_updated_at on public.tutoring_sessions;
create trigger trg_sessions_updated_at
  before update on public.tutoring_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- Creates a private profile row automatically when a user signs up.
-- SECURITY DEFINER so it can write to public.profiles during auth sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, student_number, program, year_level)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Student'),
    coalesce(new.raw_user_meta_data ->> 'student_number', ''),
    coalesce(new.raw_user_meta_data ->> 'program', ''),
    case
      when (new.raw_user_meta_data ->> 'year_level') ~ '^[1-6]$'
        then (new.raw_user_meta_data ->> 'year_level')::integer
      else 1
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevents a student from holding two confirmed bookings whose sessions overlap.
-- This is a database-level safety net behind the app's conflict checker.
create or replace function public.prevent_booking_conflicts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_start timestamptz;
  target_end timestamptz;
begin
  if new.status <> 'confirmed' then
    return new;
  end if;

  select schedule_start, schedule_end
    into target_start, target_end
    from public.tutoring_sessions
   where id = new.session_id;

  if not found then
    raise exception 'Session not found';
  end if;

  if exists (
    select 1
      from public.bookings b
      join public.tutoring_sessions s on s.id = b.session_id
     where b.user_id = new.user_id
       and b.status = 'confirmed'
       and b.id <> new.id
       and b.session_id <> new.session_id
       and s.schedule_start < target_end
       and s.schedule_end > target_start
  ) then
    raise exception 'SCHEDULE_CONFLICT: this session overlaps with another confirmed booking of yours';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bookings_prevent_conflicts on public.bookings;
create trigger trg_bookings_prevent_conflicts
  before insert or update on public.bookings
  for each row execute function public.prevent_booking_conflicts();

-- Keeps tutoring_sessions.enrolled in sync with confirmed bookings and
-- refuses bookings once the session is full.
-- SECURITY DEFINER because students may not update tutoring_sessions directly.
create or replace function public.sync_session_enrolled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'confirmed' then
      update public.tutoring_sessions
         set enrolled = enrolled + 1
       where id = new.session_id and enrolled < capacity;
      if not found then
        raise exception 'SESSION_FULL: this session has no seats left';
      end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if old.status = 'confirmed' and new.status <> 'confirmed' then
      update public.tutoring_sessions
         set enrolled = greatest(enrolled - 1, 0)
       where id = old.session_id;
    elsif old.status <> 'confirmed' and new.status = 'confirmed' then
      update public.tutoring_sessions
         set enrolled = enrolled + 1
       where id = new.session_id and enrolled < capacity;
      if not found then
        raise exception 'SESSION_FULL: this session has no seats left';
      end if;
    end if;
  elsif tg_op = 'DELETE' then
    if old.status = 'confirmed' then
      update public.tutoring_sessions
         set enrolled = greatest(enrolled - 1, 0)
       where id = old.session_id;
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_bookings_sync_enrolled on public.bookings;
create trigger trg_bookings_sync_enrolled
  after insert or update or delete on public.bookings
  for each row execute function public.sync_session_enrolled();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (students can only touch their own private data)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.tutoring_sessions enable row level security;
alter table public.bookings enable row level security;

-- ---- profiles: owner only --------------------------------------------------

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- No DELETE policy: a profile is removed only when its auth user is deleted.

-- ---- tutoring_sessions: catalog readable by signed-in students; ------------
-- ---- only the tutor who owns a session can change it -----------------------

drop policy if exists "sessions_select_authenticated" on public.tutoring_sessions;
create policy "sessions_select_authenticated"
  on public.tutoring_sessions for select
  to authenticated
  using (true);

drop policy if exists "sessions_insert_own" on public.tutoring_sessions;
create policy "sessions_insert_own"
  on public.tutoring_sessions for insert
  to authenticated
  with check (tutor_id = auth.uid());

drop policy if exists "sessions_update_own" on public.tutoring_sessions;
create policy "sessions_update_own"
  on public.tutoring_sessions for update
  to authenticated
  using (tutor_id = auth.uid())
  with check (tutor_id = auth.uid());

drop policy if exists "sessions_delete_own" on public.tutoring_sessions;
create policy "sessions_delete_own"
  on public.tutoring_sessions for delete
  to authenticated
  using (tutor_id = auth.uid());

-- ---- bookings: owner only --------------------------------------------------

drop policy if exists "bookings_select_own" on public.bookings;
create policy "bookings_select_own"
  on public.bookings for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own"
  on public.bookings for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'confirmed' and checked_in_at is null);

drop policy if exists "bookings_update_own" on public.bookings;
create policy "bookings_update_own"
  on public.bookings for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No DELETE policy: bookings are cancelled (status), not deleted.

-- ---- table privileges ------------------------------------------------------
-- The mobile app uses the publishable (anon) key, so requests run as the
-- "authenticated" role after login. Anonymous visitors get no table access.

revoke all on public.profiles from anon;
revoke all on public.tutoring_sessions from anon;
revoke all on public.bookings from anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.tutoring_sessions to authenticated;
grant select, insert, update on public.bookings to authenticated;

-- ============================================================================
-- 5. SAMPLE TUTORING SESSIONS (eight rows, always scheduled in the future)
-- ============================================================================

insert into public.tutoring_sessions (
  id, title, subject, category, description,
  tutor_name, tutor_department, tutor_rating,
  schedule_start, schedule_end,
  location_name, room, latitude, longitude, capacity, enrolled
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'Calculus I: Limits and Derivatives',
    'Calculus',
    'Mathematics',
    'Work through limits, continuity and the definition of a derivative with guided practice problems. Bring your problem sets and questions from lecture.',
    'Miguel Santos', 'BS Applied Mathematics', 4.9,
    date_trunc('day', now()) + interval '1 day 10 hours',
    date_trunc('day', now()) + interval '1 day 11 hours 30 minutes',
    'Main Library', 'Study Room 2A', 14.5999, 120.9849, 12, 6
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'General Chemistry: Stoichiometry Drills',
    'Chemistry',
    'Science',
    'Practice mole conversions, limiting reagents and reaction yields. We will solve past quiz items together and review common mistakes.',
    'Alyssa Reyes', 'BS Chemistry', 4.8,
    date_trunc('day', now()) + interval '1 day 14 hours',
    date_trunc('day', now()) + interval '1 day 16 hours',
    'Science Building', 'Room 204', 14.5989, 120.9853, 10, 7
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Data Structures: Arrays, Linked Lists and Stacks',
    'Data Structures',
    'Programming',
    'Hands-on session on linear data structures. We will trace operations, analyze time complexity and write clean C++ or Java implementations.',
    'Joshua Cruz', 'BS Computer Science', 5.0,
    date_trunc('day', now()) + interval '2 days 9 hours',
    date_trunc('day', now()) + interval '2 days 11 hours',
    'Engineering Hall', 'Computer Lab 3', 14.6004, 120.9833, 15, 9
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'English Academic Writing: Essays and Citations',
    'Academic Writing',
    'Language',
    'Improve thesis statements, paragraph structure and APA citations. You may bring a draft for peer review during the session.',
    'Sophia Dela Cruz', 'BA English Language Studies', 4.7,
    date_trunc('day', now()) + interval '2 days 15 hours',
    date_trunc('day', now()) + interval '2 days 16 hours',
    'Student Center', 'Discussion Room 1', 14.5993, 120.9835, 8, 4
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Financial Accounting: Journal Entries and T-Accounts',
    'Accounting',
    'Business',
    'Review the accounting cycle from journal entries to trial balance. We will work on a full practice set step by step.',
    'Andrea Lim', 'BS Accountancy', 4.8,
    date_trunc('day', now()) + interval '3 days 11 hours',
    date_trunc('day', now()) + interval '3 days 12 hours 30 minutes',
    'Business School', 'Room 305', 14.6007, 120.9845, 14, 8
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Statics: Free Body Diagrams and Equilibrium',
    'Statics',
    'Engineering',
    'Learn how to draw accurate free body diagrams and solve equilibrium problems for beams and trusses. Problem-solving focused.',
    'Rafael Mendoza', 'BS Civil Engineering', 4.6,
    date_trunc('day', now()) + interval '3 days 16 hours',
    date_trunc('day', now()) + interval '3 days 17 hours 30 minutes',
    'Engineering Hall', 'Room 108', 14.6004, 120.9833, 12, 10
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Philippine History: Primary Source Analysis',
    'History',
    'Humanities',
    'Read and analyze primary sources from key periods in Philippine history. We will practice building arguments for essay exams.',
    'Patricia Gomez', 'AB History', 4.9,
    date_trunc('day', now()) + interval '4 days 13 hours',
    date_trunc('day', now()) + interval '4 days 14 hours',
    'Main Library', 'Heritage Room', 14.5999, 120.9849, 10, 3
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Linear Algebra: Matrices and Determinants',
    'Linear Algebra',
    'Mathematics',
    'Practice row reduction, matrix operations and determinants. Ideal preparation for exams and for engineering mathematics courses.',
    'Miguel Santos', 'BS Applied Mathematics', 4.9,
    date_trunc('day', now()) + interval '4 days 16 hours',
    date_trunc('day', now()) + interval '4 days 17 hours 30 minutes',
    'Science Building', 'Room 110', 14.5989, 120.9853, 12, 5
  )
on conflict (id) do nothing;
