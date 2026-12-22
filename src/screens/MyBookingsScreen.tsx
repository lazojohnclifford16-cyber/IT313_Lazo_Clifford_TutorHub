import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookingCard } from '../components/BookingCard';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useCurrentUserId } from '../hooks/useAuth';
import { useBookings, useCancelBooking } from '../hooks/useBookings';
import type { MainStackParamList, MainTabParamList } from '../navigation/types';
import { getErrorMessage } from '../services/errors';
import { colors, radius, spacing, typography } from '../theme';
import type { Booking } from '../types';
import { confirmAction } from '../utils/confirm';
import { pluralize } from '../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyBookingsTab'>,
  NativeStackScreenProps<MainStackParamList>
>;

export function MyBookingsScreen({ navigation }: Props) {
  const userId = useCurrentUserId();
  const bookingsQuery = useBookings(userId);
  const cancelMutation = useCancelBooking();

  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const bookings = bookingsQuery.data ?? [];

  const handleViewSession = useCallback(
    (booking: Booking) => {
      navigation.navigate('SessionDetails', { sessionId: booking.session_id });
    },
    [navigation],
  );

  const handleCancel = useCallback(
    (booking: Booking) => {
      if (!userId) return;
      const title = booking.session?.title ?? 'this session';
      confirmAction(
        'Cancel booking',
        `Cancel your booking for "${title}"? Your seat will be released to other students.`,
        'Cancel booking',
        async () => {
          setActionError(null);
          setCancellingId(booking.id);
          try {
            await cancelMutation.mutateAsync({ bookingId: booking.id, userId });
          } catch (error) {
            setActionError(getErrorMessage(error, 'Could not cancel this booking.'));
          } finally {
            setCancellingId(null);
          }
        },
      );
    },
    [cancelMutation, userId],
  );

  const renderItem = useCallback(
    ({ item }: { item: Booking }) => (
      <BookingCard
        booking={item}
        cancelling={cancellingId === item.id}
        onCancel={handleCancel}
        onViewSession={handleViewSession}
      />
    ),
    [cancellingId, handleCancel, handleViewSession],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.greeting}>YOUR SCHEDULE</Text>
        <Text style={styles.title}>My Bookings</Text>
        <Text style={styles.subtitle}>
          Track and manage every tutoring session you booked.
        </Text>
      </View>

      {actionError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <Text style={styles.errorText}>{actionError}</Text>
        </View>
      ) : null}

      {bookingsQuery.isLoading ? (
        <LoadingState message="Loading your bookings..." />
      ) : bookingsQuery.isError ? (
        <ErrorState
          title="Could not load bookings"
          message="We could not fetch your bookings. Check your connection and try again."
          onRetry={() => bookingsQuery.refetch()}
        />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={5}
          ListHeaderComponent={
            bookings.length > 0 ? (
              <Text style={styles.countText}>
                {bookings.length} {pluralize(bookings.length, 'booking')}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="bookmark-outline"
              title="No bookings yet"
              message="Browse the Sessions tab and book a tutoring session that fits your schedule."
              actionLabel="Browse sessions"
              onAction={() => navigation.navigate('SessionsTab')}
            />
          }
          refreshControl={
            <RefreshControl
              refreshing={bookingsQuery.isRefetching}
              onRefresh={() => {
                void bookingsQuery.refetch();
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.4,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.bodyMuted,
    marginTop: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  countText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: spacing.md,
    letterSpacing: 0.2,
  },
});
