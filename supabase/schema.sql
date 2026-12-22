-- ============================================================================
-- TutorHub - Supabase PostgreSQL schema (IT313 Performance Innovative Task)
-- Run this complete file in Supabase Dashboard > SQL Editor.
-- It is safe to run more than once on a fresh project (idempotent).
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Private student profile. One row per auth user.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  student_id text not null default '' check (char_length(student_id) <= 20),
  full_name text not null check (char_length(trim(full_name)) >= 3),
  email text not null,
  course text not null default '',
  year_level integer not null default 1 check (year_level between 1 and 6),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tutoring sessions (catalog readable by signed-in students).
-- schedule_start and schedule_end are generated from schedule_date, start_time
-- and end_time in Philippine time (Asia/Manila), so the app can sort and
-- compare sessions as timestamps. available_slots = capacity - enrolled.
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
  tutor_email text not null default '',
  tutor_department text,
  tutor_rating numeric(2, 1) not null default 0 check (tutor_rating between 0 and 5),
  schedule_date date not null,
  start_time time not null,
  end_time time not null,
  schedule_start timestamptz generated always as
    ((schedule_date + start_time) at time zone 'Asia/Manila') stored,
  schedule_end timestamptz generated always as
    ((schedule_date + end_time) at time zone 'Asia/Manila') stored,
  location text not null,
  room text not null,
  latitude double precision not null,
  longitude double precision not null,
  capacity integer not null check (capacity > 0),
  enrolled integer not null default 0 check (enrolled >= 0),
  available_slots integer generated always as (capacity - enrolled) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tutoring_sessions_schedule_valid check (end_time > start_time),
  constraint tutoring_sessions_enrolled_within_capacity check (enrolled <= capacity)
);

-- Bookings made by students. Private to the student who created them.
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  session_id uuid not null references public.tutoring_sessions (id) on delete cascade,
  student_id text not null check (char_length(trim(student_id)) between 5 and 20),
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
create index if not exists idx_sessions_schedule_date on public.tutoring_sessions (schedule_date);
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
  insert into public.profiles (id, email, full_name, student_id, course, year_level)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Student'),
    coalesce(new.raw_user_meta_data ->> 'student_id', ''),
    coalesce(new.raw_user_meta_data ->> 'course', ''),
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
    raise exception 'SESSION_NOT_FOUND: session not found';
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

-- Keeps tutoring_sessions.enrolled (and therefore available_slots) in sync
-- with confirmed bookings and refuses bookings once the session is full.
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
-- 5. TRANSACTION-SAFE BOOKING AND CHECK-IN FUNCTIONS (RPC)
-- ============================================================================

-- Creates a confirmed booking after checking every rule in one transaction.
-- The session row is locked with FOR UPDATE, so concurrent requests for the
-- last seat are handled safely (one succeeds, the rest get SESSION_FULL).
create or replace function public.book_session(
  p_session_id uuid,
  p_student_id text,
  p_topic text
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.tutoring_sessions;
  v_booking public.bookings;
  v_conflict_title text;
  v_student_id text := trim(coalesce(p_student_id, ''));
  v_topic text := trim(coalesce(p_topic, ''));
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED: please log in again';
  end if;

  if char_length(v_student_id) not between 5 and 20 then
    raise exception 'VALIDATION: Student ID must be 5 to 20 characters';
  end if;

  if char_length(v_topic) not between 5 and 200 then
    raise exception 'VALIDATION: Topic must be 5 to 200 characters';
  end if;

  select * into v_session
    from public.tutoring_sessions
   where id = p_session_id
     for update;

  if not found then
    raise exception 'SESSION_NOT_FOUND: this tutoring session no longer exists';
  end if;

  if v_session.schedule_end <= now() then
    raise exception 'SESSION_ENDED: this session has already started or ended';
  end if;

  if exists (
    select 1 from public.bookings
     where user_id = v_user_id
       and session_id = p_session_id
       and status = 'confirmed'
  ) then
    raise exception 'DUPLICATE_BOOKING: you already have a confirmed booking for this session';
  end if;

  select s.title into v_conflict_title
    from public.bookings b
    join public.tutoring_sessions s on s.id = b.session_id
   where b.user_id = v_user_id
     and b.status = 'confirmed'
     and b.session_id <> p_session_id
     and s.schedule_start < v_session.schedule_end
     and s.schedule_end > v_session.schedule_start
   limit 1;

  if v_conflict_title is not null then
    raise exception 'SCHEDULE_CONFLICT: this session overlaps with your booking for "%"', v_conflict_title;
  end if;

  if v_session.enrolled >= v_session.capacity then
    raise exception 'SESSION_FULL: this session is already full';
  end if;

  insert into public.bookings (user_id, session_id, student_id, topic, status)
  values (v_user_id, p_session_id, v_student_id, v_topic, 'confirmed')
  returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.book_session(uuid, text, text) from public, anon;
grant execute on function public.book_session(uuid, text, text) to authenticated;

-- Records a check-in only when the student is within 200 m of the session
-- room and holds a confirmed, not-yet-ended booking. The distance is computed
-- in the database so a modified client cannot fake a successful check-in.
create or replace function public.check_in_booking(
  p_booking_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_booking public.bookings;
  v_session public.tutoring_sessions;
  v_distance double precision;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED: please log in again';
  end if;

  if p_latitude is null or p_longitude is null then
    raise exception 'VALIDATION: location is required for check-in';
  end if;

  select * into v_booking
    from public.bookings
   where id = p_booking_id
     and user_id = v_user_id;

  if not found then
    raise exception 'SESSION_NOT_FOUND: booking not found';
  end if;

  if v_booking.status <> 'confirmed' then
    raise exception 'INVALID_STATUS: check-in is only available for confirmed bookings';
  end if;

  select * into v_session
    from public.tutoring_sessions
   where id = v_booking.session_id;

  if not found then
    raise exception 'SESSION_NOT_FOUND: session not found';
  end if;

  if v_session.schedule_end <= now() then
    raise exception 'SESSION_ENDED: this session has already ended';
  end if;

  v_distance := 2 * 6371000 * asin(sqrt(
    power(sin(radians((v_session.latitude - p_latitude) / 2)), 2)
    + cos(radians(p_latitude)) * cos(radians(v_session.latitude))
    * power(sin(radians((v_session.longitude - p_longitude) / 2)), 2)
  ));

  if v_distance > 200 then
    raise exception 'TOO_FAR: You are % m away from the tutoring room. You must be within 200 m to check in.', round(v_distance);
  end if;

  update public.bookings
     set checked_in_at = coalesce(checked_in_at, now())
   where id = v_booking.id
  returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.check_in_booking(uuid, double precision, double precision) from public, anon;
grant execute on function public.check_in_booking(uuid, double precision, double precision) to authenticated;

-- ============================================================================
-- 6. STORAGE BUCKET FOR PROFILE PHOTOS (public bucket, owner-only writes)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view profile photos (public URLs). Writes are limited to the
-- signed-in owner's folder: avatars/<user_id>/<file>.
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- 7. SAMPLE TUTORING SESSIONS (eight rows, always scheduled in the future)
-- ============================================================================

insert into public.tutoring_sessions (
  id, title, subject, category, description,
  tutor_name, tutor_email, tutor_department, tutor_rating,
  schedule_date, start_time, end_time,
  location, room, latitude, longitude, capacity, enrolled
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'Calculus I: Limits and Derivatives',
    'Calculus',
    'Mathematics',
    'Work through limits, continuity and the definition of a derivative with guided practice problems. Bring your problem sets and questions from lecture.',
    'Miguel Santos', 'miguel.santos@university.edu', 'BS Applied Mathematics', 4.9,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 1), time '10:00', time '11:30',
    'Main Library', 'Study Room 2A', 14.5999, 120.9849, 12, 6
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'General Chemistry: Stoichiometry Drills',
    'Chemistry',
    'Science',
    'Practice mole conversions, limiting reagents and reaction yields. We will solve past quiz items together and review common mistakes.',
    'Alyssa Reyes', 'alyssa.reyes@university.edu', 'BS Chemistry', 4.8,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 1), time '14:00', time '16:00',
    'Science Building', 'Room 204', 14.5989, 120.9853, 10, 7
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Data Structures: Arrays, Linked Lists and Stacks',
    'Data Structures',
    'Programming',
    'Hands-on session on linear data structures. We will trace operations, analyze time complexity and write clean C++ or Java implementations.',
    'Joshua Cruz', 'joshua.cruz@university.edu', 'BS Computer Science', 5.0,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 2), time '09:00', time '11:00',
    'Engineering Hall', 'Computer Lab 3', 14.6004, 120.9833, 15, 9
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'English Academic Writing: Essays and Citations',
    'Academic Writing',
    'Language',
    'Improve thesis statements, paragraph structure and APA citations. You may bring a draft for peer review during the session.',
    'Sophia Dela Cruz', 'sophia.delacruz@university.edu', 'BA English Language Studies', 4.7,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 2), time '15:00', time '16:00',
    'Student Center', 'Discussion Room 1', 14.5993, 120.9835, 8, 4
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Financial Accounting: Journal Entries and T-Accounts',
    'Accounting',
    'Business',
    'Review the accounting cycle from journal entries to trial balance. We will work on a full practice set step by step.',
    'Andrea Lim', 'andrea.lim@university.edu', 'BS Accountancy', 4.8,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 3), time '11:00', time '12:30',
    'Business School', 'Room 305', 14.6007, 120.9845, 14, 8
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Statics: Free Body Diagrams and Equilibrium',
    'Statics',
    'Engineering',
    'Learn how to draw accurate free body diagrams and solve equilibrium problems for beams and trusses. Problem-solving focused.',
    'Rafael Mendoza', 'rafael.mendoza@university.edu', 'BS Civil Engineering', 4.6,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 3), time '16:00', time '17:30',
    'Engineering Hall', 'Room 108', 14.6004, 120.9833, 12, 10
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Philippine History: Primary Source Analysis',
    'History',
    'Humanities',
    'Read and analyze primary sources from key periods in Philippine history. We will practice building arguments for essay exams.',
    'Patricia Gomez', 'patricia.gomez@university.edu', 'AB History', 4.9,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 4), time '13:00', time '14:00',
    'Main Library', 'Heritage Room', 14.5999, 120.9849, 10, 3
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Linear Algebra: Matrices and Determinants',
    'Linear Algebra',
    'Mathematics',
    'Practice row reduction, matrix operations and determinants. Ideal preparation for exams and for engineering mathematics courses.',
    'Miguel Santos', 'miguel.santos@university.edu', 'BS Applied Mathematics', 4.9,
    (date_trunc('day', now() at time zone 'Asia/Manila')::date + 4), time '16:00', time '17:30',
    'Science Building', 'Room 110', 14.5989, 120.9853, 12, 5
  )
on conflict (id) do nothing;
