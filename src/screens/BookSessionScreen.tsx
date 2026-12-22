import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { Avatar } from '../components/Avatar';
import { CategoryBadge } from '../components/Badge';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCurrentUserId } from '../hooks/useAuth';
import { useBookings, useCreateBooking } from '../hooks/useBookings';
import { useProfile } from '../hooks/useProfile';
import { useSession } from '../hooks/useSessions';
import type { MainStackParamList } from '../navigation/types';
import { getErrorMessage } from '../services/errors';
import { scheduleSessionReminder } from '../services/notificationService';
import { useReminderStore } from '../stores/reminderStore';
import { colors, radius, shadows, spacing, typography } from '../theme';
import { formatSchedule } from '../utils/format';
import {
  findActiveBooking,
  findScheduleConflict,
  isSessionFull,
  seatsLeft,
} from '../utils/scheduleConflict';
import {
  hasErrors,
  validateBookingForm,
  type BookingFormValues,
  type FormErrors,
} from '../utils/validation';

type Props = NativeStackScreenProps<MainStackParamList, 'BookSession'>;

export function BookSessionScreen({ route, navigation }: Props) {
  const { sessionId } = route.params;
  const insets = useSafeAreaInsets();
  const userId = useCurrentUserId();

  const sessionQuery = useSession(sessionId);
  const bookingsQuery = useBookings(userId);
  const profileQuery = useProfile(userId);
  const createBooking = useCreateBooking();
  const addReminder = useReminderStore((state) => state.addReminder);

  const [studentNumber, setStudentNumber] = useState('');
  const [topic, setTopic] = useState('');
  const [errors, setErrors] = useState<FormErrors<BookingFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);

  // Prefill the student ID once from the saved profile; the student can still edit it.
  useEffect(() => {
    const saved = profileQuery.data?.student_number;
    if (!prefilled && saved) {
      setStudentNumber(saved);
      setPrefilled(true);
    }
  }, [profileQuery.data?.student_number, prefilled]);

  const bookings = useMemo(() => bookingsQuery.data ?? [], [bookingsQuery.data]);
  const session = sessionQuery.data;
  const activeBooking = findActiveBooking(bookings, sessionId);
  const conflict = useMemo(
    () => (session ? findScheduleConflict(session, bookings) : null),
    [session, bookings],
  );

  if (sessionQuery.isLoading) {
    return <LoadingState message="Loading booking form..." />;
  }

  if (sessionQuery.isError || !session) {
    return (
      <ErrorState
        title="Session not found"
        message="This tutoring session is no longer available for booking."
        onRetry={() => sessionQuery.refetch()}
      />
    );
  }

  const full = isSessionFull(session);
  const left = seatsLeft(session);
  const alreadyBooked = Boolean(activeBooking);

  const handleSubmit = async () => {
    const values: BookingFormValues = { studentNumber, topic };
    const nextErrors = validateBookingForm(values);
    setErrors(nextErrors);
    setFormError(null);

    if (hasErrors(nextErrors) || !userId) return;

    if (alreadyBooked) {
      setFormError('You already have a confirmed booking for this session.');
      return;
    }
    if (conflict) {
      setFormError(
        `This session overlaps with your booking for "${conflict.sessionTitle}". Cancel that booking first.`,
      );
      return;
    }
    if (full) {
      setFormError('This session is already full. Choose another schedule.');
      return;
    }

    try {
      await createBooking.mutateAsync({
        userId,
        session,
        studentNumber: values.studentNumber.trim(),
        topic: values.topic.trim(),
      });

      // Best-effort local reminder; booking succeeds even if notifications are denied.
      try {
        const reminder = await scheduleSessionReminder({
          sessionId: session.id,
          sessionTitle: session.title,
          locationName: session.location_name,
          room: session.room,
          scheduleStart: session.schedule_start,
        });
        if (reminder) addReminder(session.id, reminder);
      } catch {
        // Ignore reminder errors so the confirmed booking is not affected.
      }

      navigation.navigate('Tabs', { screen: 'MyBookingsTab' });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Booking failed. Please try again.'));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 110 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <CategoryBadge category={session.category} small />
          <Text style={styles.summaryTitle}>{session.title}</Text>
          <View style={styles.tutorRow}>
            <Avatar name={session.tutor_name} size={36} />
            <Text style={styles.tutorName}>{session.tutor_name}</Text>
          </View>
          <View style={styles.summaryMeta}>
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={15} color={colors.primary} />
              <Text style={styles.metaText}>
                {formatSchedule(session.schedule_start, session.schedule_end)}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={15} color={colors.primary} />
              <Text style={styles.metaText}>
                {session.location_name} · {session.room}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="people-outline" size={15} color={colors.primary} />
              <Text style={styles.metaText}>
                {full ? 'Session full' : `${left} ${left === 1 ? 'seat' : 'seats'} left`}
              </Text>
            </View>
          </View>
        </View>

        {alreadyBooked ? (
          <View style={styles.noticeCard}>
            <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            <View style={styles.noticeBody}>
              <Text style={styles.noticeTitle}>You already booked this session</Text>
              <Text style={styles.noticeText}>
                A confirmed booking exists for this session. You cannot book it twice.
              </Text>
            </View>
            <AppButton
              title="View my bookings"
              variant="secondary"
              compact
              onPress={() => navigation.navigate('Tabs', { screen: 'MyBookingsTab' })}
              style={styles.noticeButton}
            />
          </View>
        ) : (
          <>
            {conflict ? (
              <View style={[styles.warningCard]} testID="conflict-warning">
                <Ionicons name="warning-outline" size={20} color={colors.warning} />
                <View style={styles.noticeBody}>
                  <Text style={styles.warningTitle}>Schedule conflict detected</Text>
                  <Text style={styles.warningText}>
                    This session overlaps with your confirmed booking for{' '}
                    <Text style={styles.warningBold}>{conflict.sessionTitle}</Text> (
                    {formatSchedule(conflict.scheduleStart, conflict.scheduleEnd)}). Cancel that
                    booking before you book this one.
                  </Text>
                </View>
              </View>
            ) : null}

            {full ? (
              <View style={[styles.warningCard]} testID="full-warning">
                <Ionicons name="people-outline" size={20} color={colors.danger} />
                <View style={styles.noticeBody}>
                  <Text style={[styles.warningTitle, { color: colors.danger }]}>
                    This session is full
                  </Text>
                  <Text style={styles.warningText}>
                    All seats are taken. Choose another session from the Sessions tab.
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Booking details</Text>
              <Text style={styles.formSubtitle}>
                Both fields are required. Your tutor uses them to prepare for the session.
              </Text>

              <AppInput
                label="Student ID number"
                icon="id-card-outline"
                value={studentNumber}
                onChangeText={(text) => {
                  setStudentNumber(text);
                  if (errors.studentNumber) {
                    setErrors((prev) => ({ ...prev, studentNumber: undefined }));
                  }
                }}
                placeholder="2024-00123"
                autoCapitalize="characters"
                autoCorrect={false}
                error={errors.studentNumber}
                testID="booking-studentnumber-input"
              />
              <AppInput
                label="Topic you need help with"
                icon="help-circle-outline"
                value={topic}
                onChangeText={(text) => {
                  setTopic(text);
                  if (errors.topic) {
                    setErrors((prev) => ({ ...prev, topic: undefined }));
                  }
                }}
                placeholder="Example: Derivatives of trigonometric functions"
                multiline
                error={errors.topic}
                hint="Be specific so your tutor can prepare materials."
                testID="booking-topic-input"
              />

              {formError ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      {!alreadyBooked ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <AppButton
            title="Confirm booking"
            icon="checkmark-circle-outline"
            loading={createBooking.isPending}
            disabled={Boolean(conflict) || full}
            onPress={handleSubmit}
            testID="confirm-booking-button"
          />
        </View>
      ) : null}
    </KeyboardAvoidingView>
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
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  summaryTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  tutorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tutorName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  summaryMeta: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    flex: 1,
  },
  noticeCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  noticeBody: {
    flex: 1,
    minWidth: 180,
  },
  noticeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 2,
  },
  noticeText: {
    fontSize: 13,
    color: '#166534',
    lineHeight: 18,
  },
  noticeButton: {
    marginTop: spacing.sm,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  warningTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 2,
  },
  warningText: {
    fontSize: 13,
    color: '#92400E',
    lineHeight: 19,
  },
  warningBold: {
    fontWeight: '800',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  formTitle: {
    ...typography.heading,
    marginBottom: spacing.xs,
  },
  formSubtitle: {
    ...typography.bodyMuted,
    marginBottom: spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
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
