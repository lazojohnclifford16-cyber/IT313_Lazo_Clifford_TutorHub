# TutorHub – Campus Peer Tutoring App

**IT313 Performance Innovative Task** · React Native + Expo + TypeScript + Supabase

TutorHub is a mobile app where students find peer tutoring sessions on campus, book a seat,
and check in when they arrive at the tutoring room. Students can search and filter sessions,
manage their bookings, keep a profile with a photo, receive local session reminders, and
check in only when they are within 200 meters of the room.

---

## 1. Features

### Authentication
- Register with full name, student ID number, program, year level, email and password.
- Log in and log out.
- Input validation with clear inline error messages.
- Session persists across app restarts (AsyncStorage).

### Tutoring sessions (Sessions tab)
- Eight sample sessions on first launch (Mathematics, Science, Programming, Language,
  Business, Engineering, Humanities).
- Search by subject, title or tutor name.
- Filter by category (saved on device with AsyncStorage).
- Session cards show tutor, rating, schedule, location and seats left.
- Session details show description, seats progress, booking status and actions.
- Loading, empty, error (with retry) and pull-to-refresh states.

### Booking system
- Book a session with **student ID number** and **topic** (both required and validated).
- Duplicate booking prevention (app check + unique index + DB trigger).
- **Schedule conflict detection**: blocks a booking that overlaps another confirmed booking.
- Capacity check: full sessions cannot be booked.
- Booking status (Confirmed / Cancelled) is shown on My Bookings and Session Details.
- Cancel a booking with a confirmation dialog; the seat count updates everywhere.
- "My Bookings" updates automatically through TanStack Query invalidation.

### Profile tab
- Shows and saves student information.
- Pick a profile photo from the gallery (`expo-image-picker`) or capture one with the camera.
- Shows the account email and the current data mode (Supabase or local demo).
- Logout with confirmation.

### Device features
- **Location check-in**: asks for foreground location permission, measures the distance to
  the room with the haversine formula, and allows check-in only within **200 m**.
  A denied permission or a far location shows a clear message instead of failing silently.
- **Local reminders**: schedules a local notification 30 minutes before a booked session
  (`expo-notifications`), and can cancel it again. Permission denial is handled.
- Photo gallery and camera permissions are requested at the moment they are needed.

---

## 2. Tech stack

| Layer | Tool |
| --- | --- |
| UI | React Native 0.88, Expo SDK 58, TypeScript (strict) |
| Navigation | React Navigation 7 (native stack + bottom tabs) |
| State | Zustand (+ `persist` middleware for filters and reminders) |
| Server state | TanStack Query v5 (caching, mutations, invalidation) |
| Backend | Supabase Auth + PostgreSQL with Row Level Security |
| Local storage | AsyncStorage |
| Device APIs | expo-image-picker, expo-location, expo-notifications, expo-splash-screen |
| Tests | Jest + jest-expo + React Native Testing Library |
| Build | EAS Build (`eas.json` has a `preview` profile that builds an Android APK) |

---

## 3. Project structure

```
src/
  components/      Reusable UI (buttons, inputs, badges, avatar, SessionCard, BookingCard, states, ErrorBoundary)
  screens/         Splash, Login, Register, Sessions, SessionDetails, BookSession, MyBookings, Profile
  navigation/      RootNavigator, AuthNavigator, MainNavigator, route types
  services/        supabase client, auth/session/booking/profile/location/notification services, localStore, errors
  hooks/           useAuth, useSessions, useBookings, useProfile, useDebounce
  stores/          authStore, filterStore, reminderStore (Zustand)
  contexts/        AuthContext (restores session, subscribes to auth changes)
  types/           Domain types
  data/            sampleSessions.ts (eight sessions, generated relative to today)
  utils/           validation, scheduleConflict, distance, format, confirm, categoryTheme
  theme/           Design tokens (colors, spacing, radius, typography, shadows)
supabase/
  schema.sql       Tables, indexes, triggers, RLS policies, eight sample sessions
scripts/
  generate-assets.js  Generates the icon/splash PNGs without external image tools
assets/            App icon, adaptive icon layers, splash image, favicon
App.tsx            ErrorBoundary > SafeAreaProvider > QueryClientProvider > AuthProvider > RootNavigator
eas.json           EAS build profiles (development, preview APK, production)
.env.example       Supabase environment variable template
```

---

## 4. Two data modes

TutorHub selects its data source from the environment:

1. **Supabase mode** – when `.env` contains a real `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Auth, sessions, bookings and profile use Supabase.
2. **Local demo mode** – when those values are missing. A small repository in
   `src/services/localStore.ts` stores demo users, sessions and bookings in AsyncStorage
   so every screen can be shown and tested without a server. The Login screen shows a
   "Demo mode" banner when this mode is active.

Demo mode is for offline demonstrations only. Passwords there use a simple non-cryptographic
hash and data lives on the device.

---

## 5. Getting started

### Prerequisites
- Node.js LTS (20 or newer) and npm
- For a phone build: Expo Go (for most screens) or an EAS development/preview build
- Optional: Android Studio emulator, or the Expo Go app on a physical phone

> Note: on the original machine Node.js was not installed. A portable copy of Node 26
> lives in `.tools/node` (ignored by Git). In Git Bash use:
> `export PATH="$PWD/.tools/node:$PATH"` before running npm/npx commands, or install
> Node.js LTS normally from nodejs.org.

### Install and run

```bash
npm install
npm start          # Expo dev server (scan the QR code with Expo Go)
npm run web        # Run in the browser (demo mode works here)
npm run android    # Open on an Android emulator/device
```

### Environment variables

```bash
cp .env.example .env
```

Then edit `.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

- `.env` is in `.gitignore` and must never be committed.
- Use only the **publishable (anon) key** in the app. Never put the service role key
  in a mobile app or in a public file.
- After changing `.env`, restart the dev server.

---

## 6. Supabase setup

1. Create a project at supabase.com.
2. Open **SQL Editor** (left menu) → **New query** → paste the whole of
   `supabase/schema.sql` → click **Run**. The script is idempotent and creates:
   tables, indexes, triggers, RLS policies, the `book_session` and `check_in_booking`
   functions, the public `avatars` Storage bucket with owner-only write policies, and the
   eight sample sessions (scheduled relative to today in Philippine time).
   If an older version of this schema was already applied to the project, drop the old
   tables first (`drop table if exists public.bookings, public.tutoring_sessions, public.profiles cascade;`)
   and run the new file.
3. In **Project Settings → API Keys**, copy the Project URL and the **publishable** key
   into `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Never put the secret/service role key in `.env`.
4. Authentication → Sign In / Providers → Email: for classroom demos you can turn **off**
   "Confirm email" so students can log in right after registering. If it stays on, the app
   tells the user to confirm the email first and then log in.
5. Storage check: the SQL script creates the public `avatars` bucket. In **Storage** you
   should see it with a 2 MB limit and JPEG/PNG/WebP files allowed. Only signed-in users
   can write inside their own folder (`avatars/<user_id>/...`).
6. Restart the app (`npx expo start -c` clears the cached environment). The Login screen
   will no longer show the demo banner.

### Tables

| Table | Purpose | Privacy |
| --- | --- | --- |
| `profiles` | One private profile per auth user (`student_id`, `full_name`, `email`, `course`, `year_level`, `avatar_url`) | Owner only (`auth.uid() = id`) |
| `tutoring_sessions` | Tutoring sessions catalog | Read by signed-in students; changed only by the owning tutor (`tutor_id = auth.uid()`) |
| `bookings` | Session bookings made by students (`user_id`, `session_id`, `student_id`, `topic`, `status`, `checked_in_at`) | Owner only (`auth.uid() = user_id`) |

### Security and integrity in `schema.sql`
- **Row Level Security is enabled on all three tables.** Policies are restricted to the
  `authenticated` role and to rows that belong to the current user. Anonymous visitors get
  no table access (`revoke` + no anon policies). There are no `using (true)` write policies
  and no policies that let a user read another user's profile or bookings.
- `bookings_insert_own` only allows a student to insert a confirmed booking for themselves.
- Unique partial index `uq_bookings_active_booking` (user, session) where
  `status = 'confirmed'` prevents duplicate active bookings.
- Trigger `prevent_booking_conflicts` rejects a confirmed booking that overlaps another
  confirmed booking of the same student (database-level conflict check).
- Trigger `sync_session_enrolled` keeps `enrolled` in sync when bookings are created,
  cancelled, re-confirmed or deleted, and refuses bookings when the session is full.
- Trigger `handle_new_user` creates the private profile row automatically after sign-up
  from the metadata sent by the app.
- `set_updated_at` trigger keeps `updated_at` current on all tables.
- `book_session(p_session_id, p_student_id, p_topic)` RPC checks validation, session end
  time, duplicate booking, schedule conflict and seat availability in one transaction.
  It locks the session row (`FOR UPDATE`), so two students cannot take the same last seat.
- `check_in_booking(p_booking_id, p_latitude, p_longitude)` RPC checks ownership, booking
  status and booking time, computes the Haversine distance in SQL, rejects check-ins
  farther than 200 m, and records `checked_in_at` only when it succeeds.
- `tutoring_sessions` stores `schedule_date`, `start_time`, `end_time` and generates
  `schedule_start`/`schedule_end` (Asia/Manila); `available_slots` is generated from
  `capacity - enrolled`.
- Storage bucket `avatars`: public read, writes allowed only inside the owner's folder
  (`(storage.foldername(name))[1] = auth.uid()::text`).
- `set_updated_at` trigger keeps `updated_at` current on all tables.
- Indexes on schedule date/start, category, bookings by user, session and status.

---

## 7. Important code explained

- **`src/utils/scheduleConflict.ts`** – `intervalsOverlap` returns true when two time
  ranges overlap (`startA < endB && startB < endA`); touching ranges do not conflict.
  `findScheduleConflict` checks the target session against the student's confirmed
  bookings only (cancelled ones are ignored and the same session is skipped because
  duplicates are handled separately). `findActiveBooking`, `seatsLeft` and `isSessionFull`
  are small helpers used by the screens.
- **`src/utils/distance.ts`** – `haversineDistanceMeters` computes the great-circle
  distance; `isWithinCheckInRadius` compares it with `CHECK_IN_RADIUS_METERS = 200`.
- **`src/services/bookingService.ts`** – in Supabase mode, booking calls the
  `book_session` RPC and check-in calls the `check_in_booking` RPC. The database checks
  duplicates, schedule conflicts, seat availability and the 200 m check-in radius, then
  returns the saved booking. The app reports success only after that database response.
  Demo mode keeps the same rules in `localStore.ts`.
- **`src/services/profileService.ts`** – loads/updates the private profile and uploads new
  profile photos (base64 from Expo Image Picker) to the `avatars` Storage bucket under
  `<user_id>/avatar-<time>.jpg`, then stores the public URL in `profiles.avatar_url`.
- **`src/services/supabase.ts`** – loads the React Native URL polyfill, reads the two
  `EXPO_PUBLIC_*` variables, rejects placeholder or secret keys, creates the client with
  AsyncStorage session persistence and automatic token refresh.
- **`src/hooks/useBookings.ts`** – mutations update the cached bookings list immediately
  and invalidate `bookings` and `sessions`, so My Bookings, seat counts and Session Details
  update without manual refresh.
- **`src/stores/authStore.ts` + `AuthContext`** – the store holds `user` and `initialized`.
  `AuthProvider` restores the saved session once and subscribes to Supabase auth events.
  `RootNavigator` shows the Splash screen until `initialized`, then picks the auth stack or
  the main stack. Navigation switches automatically after login/logout.
- **`src/components/SessionCard.tsx`** – memoized with `React.memo` and used inside a
  `FlatList` with `initialNumToRender`, `maxToRenderPerBatch`, `windowSize` and
  `removeClippedSubviews` for smoother scrolling.
- **`src/components/ErrorBoundary.tsx`** – catches unexpected render errors and shows a
  fallback with a reload button, instead of a blank screen.

### Original enhancements (beyond the basic requirements)
1. **Schedule conflict checker** implemented in three layers: pure TypeScript utility with
   unit tests, pre-submit UI warning in Book Session, and a PostgreSQL trigger as a final
   safety net.
2. **Seat counter trigger** that keeps `enrolled` accurate and blocks overbooking at the
   database level.
3. **Offline demo store** so the complete app works and can be graded even before Supabase
   credentials are added.
4. **Location-verified check-in** with haversine distance and stored `checked_in_at`.
5. **Persistent reminders** tracked per session in a Zustand store so they can be cancelled.

---

## 8. Quality checks

```bash
npm run typecheck    # npx tsc --noEmit
npm test             # Jest: unit + component tests
npx expo export --platform web   # production bundle check
```

Verified on this project (2026-12-22, after the Supabase integration update):
- `npx tsc --noEmit` → exit code 0, no errors.
- `npm test` → **9 test suites passed, 59 tests passed**
  (`validation`, `scheduleConflict`, `distance`, `base64`, `supabaseConfig`,
  `bookingService` RPC error mapping, `sessionService/filterSessions`, `SessionCard`,
  `LoginScreen`).
- `npx expo export --platform web` → bundle exported successfully.
- Web demo run: Login → Register → Sessions (8 sessions) → Session Details → Book Session
  (validation error shown, then booking succeeds) → My Bookings (Confirmed) → Session
  Details (shows booking, seat count 7/12, "Check in" shows the permission-denied message
  when location access is unavailable) → Profile.
- **Not verified yet:** live Supabase operations (SQL script, auth, RLS, RPCs, Storage)
  because the publishable key was not supplied; camera/gallery/location/notifications on a
  real device; and the EAS APK build (needs the owner's Expo account).

---

## 9. EAS Build (Android APK preview)

```bash
npm install -g eas-cli
eas login                      # use your Expo account
eas init                       # links the project and writes the project id
eas build -p android --profile preview
```

`eas.json` defines:
- `development` – development client, internal distribution, APK
- `preview` – internal distribution, **APK** (use this for submission/demo)
- `production` – Android App Bundle, auto-increment version

The APK build has **not** been run yet because it requires the owner's Expo account.

---

## 10. Git and GitHub

- The repository was initialized with Git and contains small, descriptive commits per
  feature (see `git log --oneline`).
- `.env`, `.tools/`, `node_modules/`, `.expo/`, `dist/` are ignored.
- Commits use the identity configured locally in this repository
  (`TutorHub Student <tutorhub.student@example.com>`). To use your own name on future
  commits:

```bash
git config user.name "Your Name"
git config user.email "your@email.com"
```

To publish to GitHub:

```bash
# create an empty repository on github.com first (do not add a README there)
git remote add origin https://github.com/<your-username>/tutorhub.git
git branch -M main
git push -u origin main
```

Before pushing, confirm `.env` is not tracked: `git status --ignored` should list `.env`.

---

## 11. Demo video preparation (5–7 minutes)

1. **Intro (20 s)** – app name, purpose, and that the demo runs in Demo mode (or Supabase mode).
2. **Register & validation (40 s)** – try submitting an empty form, then create an account.
3. **Sessions (60 s)** – show 8 sessions, search "calculus", pick a category, pull to refresh.
4. **Session details (40 s)** – tutor info, schedule, location, seats, reminder button.
5. **Booking (60 s)** – show empty-topic validation, then book; show My Bookings confirmed.
6. **Conflict & duplicate checks (60 s)** – try booking the same session again (blocked),
   open another session and show how a conflicting slot is blocked, then cancel a booking.
7. **Device features (60 s)** – check-in button shows the 200 m rule and permission message;
   explain the reminder notification (30 min before).
8. **Profile (40 s)** – edit a field, pick/capture a photo on a device, save, log out and
   log back in to show persistence.
9. **Code highlights (40 s)** – `scheduleConflict.ts`, `distance.ts`, `schema.sql` RLS, tests.

---

## 12. Submission checklist

- [x] Expo TypeScript project, React Navigation 7, Zustand, TanStack Query, AsyncStorage
- [x] All 8 screens + bottom tabs (Sessions, My Bookings, Profile)
- [x] Auth (register, login, logout, persistence, validation)
- [x] Sessions list, search, category filter, states, session details
- [x] Booking form with student ID + topic, validation, duplicate and conflict checks,
      status, cancel, automatic My Bookings update
- [x] Profile with gallery + camera photo, save, logout
- [x] Location permission + 200 m check-in + denial handling
- [x] Local session reminders + permission handling
- [x] `supabase/schema.sql` (PKs, FKs, types, timestamps, indexes, RLS, policies, 8 samples)
- [x] `.env.example`, `.env` ignored, only publishable key used
- [x] Folder structure under `src/` and `supabase/`
- [x] Error boundary, performance settings on lists, memoized card
- [x] 48 unit and component tests passing, TypeScript clean
- [x] App name, icon, adaptive icon, splash screen configured
- [x] `eas.json` with Android APK preview profile
- [x] 25+ meaningful Git commits
- [x] README with setup, schema notes, code explanation, demo guide
- [ ] Add real Supabase credentials to `.env` and run `supabase/schema.sql`
- [ ] Test on a physical Android device with Expo Go / preview build
- [ ] Run `eas build -p android --profile preview` to produce the APK
- [ ] Record the demo video
- [ ] Push to GitHub and submit the repository link + APK

---

## 13. Known limitations

- Live Supabase features (auth, RLS policies, triggers, RPCs, Storage upload) are written
  but were not executed against the live project because the publishable key was not
  supplied. The app stays in demo mode until `.env` has the real publishable key.
- Camera, gallery, GPS and notification delivery cannot be fully tested in the web preview;
  they need a phone (Expo Go supports local notifications and these modules).
- Sample session coordinates use a sample campus area near Manila. Update the latitude and
  longitude values in `sampleSessions.ts` and `schema.sql` if your campus is elsewhere.
- In demo mode only, avatar photos are saved as a base64 data URL on the device. In
  Supabase mode, photos are uploaded to the `avatars` Storage bucket and only the public
  URL is saved in `profiles.avatar_url`.
