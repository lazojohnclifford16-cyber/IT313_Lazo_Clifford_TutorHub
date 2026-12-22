import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadows, spacing } from '../theme';
import type { Booking } from '../types';
import { formatDateTime, formatSchedule } from '../utils/format';
import { isSessionPast } from '../utils/format';
import { AppButton } from './AppButton';
import { Avatar } from './Avatar';
import { StatusBadge } from './Badge';

interface BookingCardProps {
  booking: Booking;
  cancelling?: boolean;
  onCancel: (booking: Booking) => void;
  onViewSession: (booking: Booking) => void;
}

function BookingCardComponent({
  booking,
  cancelling = false,
  onCancel,
  onViewSession,
}: BookingCardProps) {
  const session = booking.session;
  const past = session ? isSessionPast(session) : true;
  const canCancel = booking.status === 'confirmed' && !past;
  const reference = `#${booking.id.slice(-6).toUpperCase()}`;

  return (
    <View style={styles.card} testID={`booking-card-${booking.id}`}>
      <View style={styles.topRow}>
        <StatusBadge status={booking.status} />
        <Text style={styles.reference}>Ref {reference}</Text>
      </View>

      <Text style={styles.title}>{session?.title ?? 'Session no longer available'}</Text>

      {session ? (
        <>
          <View style={styles.tutorRow}>
            <Avatar name={session.tutor_name} size={32} />
            <Text style={styles.tutorName}>{session.tutor_name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={15} color={colors.primary} />
            <Text style={styles.infoText}>
              {formatSchedule(session.schedule_start, session.schedule_end)}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={15} color={colors.primary} />
            <Text style={styles.infoText}>
              {session.location_name} · {session.room}
            </Text>
          </View>
        </>
      ) : null}

      <View style={styles.detailsBox}>
        <View style={styles.detailLine}>
          <Text style={styles.detailLabel}>Student ID</Text>
          <Text style={styles.detailValue}>{booking.student_number}</Text>
        </View>
        <View style={styles.detailLine}>
          <Text style={styles.detailLabel}>Topic</Text>
          <Text style={styles.detailValue}>{booking.topic}</Text>
        </View>
        <View style={styles.detailLine}>
          <Text style={styles.detailLabel}>Checked in</Text>
          <Text style={styles.detailValue}>
            {booking.checked_in_at ? formatDateTime(booking.checked_in_at) : 'Not yet'}
          </Text>
        </View>
      </View>

      {booking.status === 'cancelled' ? (
        <Text style={styles.cancelledNote}>
          This booking was cancelled. You can book the session again from Sessions.
        </Text>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          title="View session"
          variant="secondary"
          compact
          fullWidth={false}
          icon="eye-outline"
          onPress={() => onViewSession(booking)}
          style={styles.actionButton}
        />
        {canCancel ? (
          <AppButton
            title="Cancel booking"
            variant="danger"
            compact
            fullWidth={false}
            icon="close-circle-outline"
            loading={cancelling}
            onPress={() => onCancel(booking)}
            style={styles.actionButton}
          />
        ) : null}
      </View>
    </View>
  );
}

export const BookingCard = React.memo(BookingCardComponent);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  reference: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.3,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  tutorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  tutorName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs + 2,
  },
  infoText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
    flex: 1,
  },
  detailsBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  detailLine: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  detailLabel: {
    width: 84,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingTop: 1,
  },
  detailValue: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.text,
  },
  cancelledNote: {
    fontSize: 12.5,
    color: colors.danger,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  actionButton: {
    flexGrow: 1,
  },
});
