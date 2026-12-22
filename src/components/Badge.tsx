import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing } from '../theme';
import type { BookingStatus, SessionCategory } from '../types';
import { getCategoryColor } from '../utils/categoryTheme';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONES: Record<Tone, { background: string; text: string }> = {
  primary: { background: '#E0E7FF', text: '#3730A3' },
  success: { background: '#DCFCE7', text: '#166534' },
  warning: { background: '#FEF3C7', text: '#92400E' },
  danger: { background: '#FEE2E2', text: '#B91C1C' },
  info: { background: '#E0F2FE', text: '#075985' },
  neutral: { background: '#F1F5F9', text: '#475569' },
};

const STATUS_TONE: Record<BookingStatus, Tone> = {
  confirmed: 'success',
  cancelled: 'danger',
  completed: 'info',
};

interface BadgeProps {
  label: string;
  tone?: Tone;
  small?: boolean;
}

export function Badge({ label, tone = 'neutral', small = false }: BadgeProps) {
  const palette = TONES[tone];
  return (
    <View
      style={[
        styles.badge,
        small && styles.small,
        { backgroundColor: palette.background },
      ]}
    >
      <Text style={[styles.text, small && styles.smallText, { color: palette.text }]}>
        {label}
      </Text>
    </View>
  );
}

interface CategoryBadgeProps {
  category: SessionCategory;
  small?: boolean;
}

export function CategoryBadge({ category, small }: CategoryBadgeProps) {
  const palette = getCategoryColor(category);
  return (
    <View
      style={[styles.badge, small && styles.small, { backgroundColor: palette.background }]}
    >
      <Text style={[styles.text, small && styles.smallText, { color: palette.text }]}>
        {category}
      </Text>
    </View>
  );
}

interface StatusBadgeProps {
  status: BookingStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return <Badge label={label} tone={STATUS_TONE[status]} small />;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  small: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  smallText: {
    fontSize: 11,
  },
});
