import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadows, spacing } from '../theme';
import type { TutoringSession } from '../types';
import { formatSchedule } from '../utils/format';
import { isSessionFull, seatsLeft } from '../utils/scheduleConflict';
import { Avatar } from './Avatar';
import { Badge, CategoryBadge } from './Badge';

interface SessionCardProps {
  session: TutoringSession;
  onPress: (session: TutoringSession) => void;
  isBooked?: boolean;
}

function SessionCardComponent({ session, onPress, isBooked = false }: SessionCardProps) {
  const left = seatsLeft(session);
  const full = isSessionFull(session);

  return (
    <Pressable
      testID={`session-card-${session.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Open ${session.title} by ${session.tutor_name}`}
      onPress={() => onPress(session)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <CategoryBadge category={session.category} small />
        {isBooked ? <Badge label="Booked" tone="primary" small /> : null}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {session.title}
      </Text>

      <View style={styles.tutorRow}>
        <Avatar name={session.tutor_name} size={36} />
        <View style={styles.tutorInfo}>
          <Text style={styles.tutorName} numberOfLines={1}>
            {session.tutor_name}
          </Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color={colors.accent} />
            <Text style={styles.tutorMeta}>
              {session.tutor_rating.toFixed(1)}
              {session.tutor_department ? ` · ${session.tutor_department}` : ''}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.metaBlock}>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={15} color={colors.primary} />
          <Text style={styles.metaText}>
            {formatSchedule(session.schedule_start, session.schedule_end)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={15} color={colors.primary} />
          <Text style={styles.metaText} numberOfLines={1}>
            {session.location_name} · {session.room}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.seatsRow}>
          <Ionicons
            name={full ? 'people-outline' : 'people'}
            size={14}
            color={full ? colors.danger : colors.success}
          />
          <Text style={[styles.seatsText, full && { color: colors.danger }]}>
            {full ? 'Session full' : `${left} ${left === 1 ? 'seat' : 'seats'} left`}
          </Text>
        </View>
        <Text style={styles.detailsLink}>View details ›</Text>
      </View>
    </Pressable>
  );
}

/** Memoized card so long lists only re-render when a session or booking state changes. */
export const SessionCard = memo(SessionCardComponent);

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
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.995 }],
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
    marginBottom: spacing.md,
  },
  tutorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tutorInfo: {
    flex: 1,
  },
  tutorName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  tutorMeta: {
    fontSize: 12.5,
    color: colors.textMuted,
    flexShrink: 1,
  },
  metaBlock: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs + 2,
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  seatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  seatsText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.success,
  },
  detailsLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
});
