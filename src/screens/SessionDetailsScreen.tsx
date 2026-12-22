import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { Avatar } from '../components/Avatar';
import { CategoryBadge, StatusBadge } from '../components/Badge';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCurrentUserId } from '../hooks/useAuth';
import { useBookings, useCheckInBooking } from '../hooks/useBookings';
import { useSession } from '../hooks/useSessions';
import type { MainStackParamList } from '../navigation/types';
import { useReminderStore } from '../stores/reminderStore';
import { colors, radius, shadows, spacing, typography } from '../theme';
import {
  CHECK_IN_RADIUS_METERS,
  formatDistance,
  haversineDistanceMeters,
} from '../utils/distance';
import {
  formatDate,
  formatDateTime,
  formatTime,
  isSessionPast,
} from '../utils/format';
import { findActiveBooking, isSessionFull, seatsLeft } from '../utils/scheduleConflict';
import { getErrorMessage } from '../services/errors';
import { getCurrentCoords, requestLocationPermission } from '../services/locationService';
import {
  cancelScheduledReminder,
  REMINDER_LEAD_MINUTES,
  scheduleSessionReminder,
} from '../services/notificationService';

type Props = NativeStackScreenProps<MainStackParamList, 'SessionDetails'>;

interface Feedback {
  tone: 'success' | 'error' | 'info';
  text: string;
}

const FEEDBACK_COLORS: Record<Feedback['tone'], { bg: string; fg: string }> = {
  success: { bg: colors.successSoft, fg: '#166534' },
  error: { bg: colors.dangerSoft, fg: colors.danger },
  info: { bg: colors.infoSoft, fg: colors.info },
};

function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  const palette = FEEDBACK_COLORS[feedback.tone];
  const iconName =
    feedback.tone === 'success'
      ? 'checkmark-circle-outline'
      : feedback.tone === 'error'
        ? 'alert-circle-outline'
        : 'information-circle-outline';
  return (
    <View style={[styles.feedback, { backgroundColor: palette.bg }]}>
      <Ionicons name={iconName} size={17} color={palette.fg} />
      <Text style={[styles.feedbackText, { color: palette.fg }]}>{feedback.text}</Text>
    </View>
  );
}

export function SessionDetailsScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const insets = useSafeAreaInsets();
  const userId = useCurrentUserId();

  const sessionQuery = useSession(sessionId);
  const bookingsQuery = useBookings(userId);
  const checkInMutation = useCheckInBooking();

  const reminder = useReminderStore((state) => state.reminders[sessionId]);
  const addReminder = useReminderStore((state) => state.addReminder);
  const removeReminder = useReminderStore((state) => state.removeReminder);

  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInFeedback, setCheckInFeedback] = useState<Feedback | null>(null);
  const [schedulingReminder, setSchedulingReminder] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState<Feedback | null>(null);

  const session = sessionQuery.data;

  if (sessionQuery.isLoading) {
    return <LoadingState message="Loading session details..." />;
  }

  if (sessionQuery.isError || !session) {
    return (
      <ErrorState
        title="Session not found"
        message="This tutoring session may have been removed. Go back and choose another session."
        onRetry={() => sessionQuery.refetch()}
      />
    );
  }

  const booking = findActiveBooking(bookingsQuery.data ?? [], sessionId);
  const past = isSessionPast(session);
  const full = isSessionFull(session);
  const left = seatsLeft(session);
  const fillRatio = Math.min(session.enrolled / Math.max(session.capacity, 1), 1);

  const handleCheckIn = async () => {
    if (!booking || !userId) return;
    setCheckInFeedback(null);
    setCheckingIn(true);
    try {
      const permission = await requestLocationPermission();
      if (!permission.granted) {
        setCheckInFeedback({ tone: 'error', text: permission.message });
        return;
      }

      const coords = await getCurrentCoords();
      const distance = haversineDistanceMeters(
        coords.latitude,
        coords.longitude,
        session.latitude,
        session.longitude,
      );

      if (distance > CHECK_IN_RADIUS_METERS) {
        setCheckInFeedback({
          tone: 'error',
          text: `You are ${formatDistance(distance)} away from ${session.location} · ${session.room}. You must be within ${CHECK_IN_RADIUS_METERS} m to check in.`,
        });
        return;
      }

      // The database checks the 200 m radius again and records the check-in.
      const updated = await checkInMutation.mutateAsync({
        bookingId: booking.id,
        userId,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      setCheckInFeedback({
        tone: 'success',
        text: `Checked in at ${formatTime(updated.checked_in_at ?? new Date().toISOString())}. You are ${formatDistance(distance)} from the room.`,
      });
    } catch (error) {
      setCheckInFeedback({
        tone: 'error',
        text: getErrorMessage(error, 'Check-in failed. Please try again.'),
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const handleReminder = async () => {
    setReminderFeedback(null);
    setSchedulingReminder(true);
    try {
      if (reminder) {
        await cancelScheduledReminder(reminder.notificationId);
        removeReminder(sessionId);
        setReminderFeedback({ tone: 'info', text: 'Session reminder cancelled.' });
        return;
      }

      const result = await scheduleSessionReminder({
        sessionId: session.id,
        sessionTitle: session.title,
        locationName: session.location,
        room: session.room,
        scheduleStart: session.schedule_start,
      });

      if (!result) {
        setReminderFeedback({
          tone: 'error',
          text: `Could not schedule a reminder. Allow notifications for TutorHub in device settings. Reminders are sent ${REMINDER_LEAD_MINUTES} minutes before the session starts.`,
        });
        return;
      }

      addReminder(sessionId, result);
      setReminderFeedback({
        tone: 'success',
        text: `Reminder set for ${formatDateTime(result.triggerAt)}, ${REMINDER_LEAD_MINUTES} minutes before the session.`,
      });
    } catch (error) {
      setReminderFeedback({
        tone: 'error',
        text: getErrorMessage(error, 'Could not schedule the reminder.'),
      });
    } finally {
      setSchedulingReminder(false);
    }
  };

  let footerTitle = 'Book this session';
  let footerDisabled = false;
  let footerAction: () => void = () => navigation.navigate('BookSession', { sessionId });

  if (past) {
    footerTitle = 'Session ended';
    footerDisabled = true;
  } else if (booking) {
    footerTitle = 'You are booked for this session';
    footerDisabled = true;
  } else if (full) {
    footerTitle = 'Session is full';
    footerDisabled = true;
  }

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 110 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <CategoryBadge category={session.category} small />
            {past ? (
              <View style={styles.endedTag}>
                <Text style={styles.endedText}>Ended</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.title}>{session.title}</Text>
          <Text style={styles.subject}>{session.subject}</Text>

          <View style={styles.tutorRow}>
            <Avatar name={session.tutor_name} size={48} />
            <View style={styles.tutorInfo}>
              <Text style={styles.tutorName}>{session.tutor_name}</Text>
              <Text style={styles.tutorDept}>
                {session.tutor_department ?? 'Peer tutor'}
              </Text>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={colors.accent} />
                <Text style={styles.ratingText}>{session.tutor_rating.toFixed(1)} rating</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>SCHEDULE</Text>
            <Text style={styles.infoValue}>{formatDate(session.schedule_start)}</Text>
            <Text style={styles.infoSub}>
              {formatTime(session.schedule_start)} – {formatTime(session.schedule_end)}
            </Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons name="location-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>LOCATION</Text>
            <Text style={styles.infoValue}>{session.location}</Text>
            <Text style={styles.infoSub}>
              {session.room} · Check-in within {CHECK_IN_RADIUS_METERS} m
            </Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons name="people-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>SEATS</Text>
            <Text style={styles.infoValue}>
              {session.enrolled} of {session.capacity} filled
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${fillRatio * 100}%` }]} />
            </View>
            <Text style={styles.infoSub}>
              {full ? 'Session full' : `${left} ${left === 1 ? 'seat' : 'seats'} left`}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About this session</Text>
          <Text style={styles.description}>{session.description}</Text>
        </View>

        {past ? (
          <View style={styles.endedCard}>
            <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
            <Text style={styles.endedCardText}>
              This session has already ended. Browse upcoming sessions to book a new one.
            </Text>
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Session reminder</Text>
            <Text style={styles.reminderHint}>
              Get a local notification {REMINDER_LEAD_MINUTES} minutes before the session
              starts on this device.
            </Text>
            <AppButton
              title={reminder ? 'Cancel reminder' : 'Remind me before this session'}
              icon={reminder ? 'notifications-off-outline' : 'notifications-outline'}
              variant={reminder ? 'secondary' : 'outline'}
              loading={schedulingReminder}
              onPress={handleReminder}
              testID="reminder-button"
            />
            {reminderFeedback ? <FeedbackBanner feedback={reminderFeedback} /> : null}
          </View>
        )}

        {booking ? (
          <View style={styles.bookingCard}>
            <View style={styles.bookingHeader}>
              <Text style={styles.sectionTitle}>Your booking</Text>
              <StatusBadge status={booking.status} />
            </View>
            <View style={styles.bookingLine}>
              <Text style={styles.bookingLabel}>Student ID</Text>
              <Text style={styles.bookingValue}>{booking.student_id}</Text>
            </View>
            <View style={styles.bookingLine}>
              <Text style={styles.bookingLabel}>Topic</Text>
              <Text style={styles.bookingValue}>{booking.topic}</Text>
            </View>
            {booking.checked_in_at ? (
              <View style={styles.checkedInRow}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={styles.checkedInText}>
                  Checked in at {formatDateTime(booking.checked_in_at)}
                </Text>
              </View>
            ) : (
              <>
                <AppButton
                  title="Check in at the tutoring room"
                  icon="navigate-outline"
                  variant="secondary"
                  loading={checkingIn}
                  disabled={past}
                  onPress={handleCheckIn}
                  testID="check-in-button"
                />
                <Text style={styles.checkInHint}>
                  Allow location access. Check-in works when you are within{' '}
                  {CHECK_IN_RADIUS_METERS} m of {session.location}, {session.room}.
                </Text>
              </>
            )}
            {checkInFeedback ? <FeedbackBanner feedback={checkInFeedback} /> : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <AppButton
          title={footerTitle}
          icon={footerDisabled ? undefined : 'add-circle-outline'}
          disabled={footerDisabled}
          onPress={footerAction}
          testID="session-footer-button"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: spacing.xl,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  endedTag: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  endedText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
    marginBottom: spacing.xs,
  },
  subject: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  tutorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  tutorInfo: {
    flex: 1,
  },
  tutorName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.text,
  },
  tutorDept: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  ratingText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  infoCard: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  infoIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBody: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 15.5,
    fontWeight: '700',
    color: colors.text,
  },
  infoSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  progressTrack: {
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.subheading,
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  reminderHint: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  endedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  endedCardText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  bookingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.primarySoft,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  bookingLine: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  bookingLabel: {
    width: 84,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingTop: 1,
  },
  bookingValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  checkedInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  checkedInText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
  },
  checkInHint: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
});
