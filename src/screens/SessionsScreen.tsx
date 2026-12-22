import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryFilter } from '../components/CategoryFilter';
import { SearchBar } from '../components/SearchBar';
import { SessionCard } from '../components/SessionCard';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useCurrentUserId } from '../hooks/useAuth';
import { useBookings } from '../hooks/useBookings';
import { useDebounce } from '../hooks/useDebounce';
import { useProfile } from '../hooks/useProfile';
import { useSessions } from '../hooks/useSessions';
import type { MainStackParamList, MainTabParamList } from '../navigation/types';
import { filterSessions } from '../services/sessionService';
import { useFilterStore } from '../stores/filterStore';
import { colors, spacing, typography } from '../theme';
import type { TutoringSession } from '../types';
import { pluralize } from '../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'SessionsTab'>,
  NativeStackScreenProps<MainStackParamList>
>;

export function SessionsScreen({ navigation }: Props) {
  const userId = useCurrentUserId();
  const sessionsQuery = useSessions();
  const bookingsQuery = useBookings(userId);
  const profileQuery = useProfile(userId);

  const search = useFilterStore((state) => state.search);
  const category = useFilterStore((state) => state.category);
  const setSearch = useFilterStore((state) => state.setSearch);
  const setCategory = useFilterStore((state) => state.setCategory);
  const resetFilters = useFilterStore((state) => state.reset);

  const debouncedSearch = useDebounce(search, 200);

  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const filteredSessions = useMemo(
    () => filterSessions(sessions, { search: debouncedSearch, category }),
    [sessions, debouncedSearch, category],
  );

  const bookedSessionIds = useMemo(
    () =>
      new Set(
        (bookingsQuery.data ?? [])
          .filter((booking) => booking.status === 'confirmed')
          .map((booking) => booking.session_id),
      ),
    [bookingsQuery.data],
  );

  const firstName = profileQuery.data?.full_name?.trim().split(/\s+/)[0] ?? 'Student';

  const handleOpenSession = useCallback(
    (session: TutoringSession) => {
      navigation.navigate('SessionDetails', { sessionId: session.id });
    },
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: TutoringSession }) => (
      <SessionCard
        session={item}
        onPress={handleOpenSession}
        isBooked={bookedSessionIds.has(item.id)}
      />
    ),
    [handleOpenSession, bookedSessionIds],
  );

  const hasActiveFilters = search.trim().length > 0 || category !== 'All';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.greeting}>Hello, {firstName}</Text>
        <Text style={styles.title}>Find a tutor session</Text>
        <Text style={styles.subtitle}>
          Book a peer tutoring session that fits your schedule.
        </Text>

        <View style={styles.searchWrap}>
          <SearchBar value={search} onChangeText={setSearch} />
        </View>
        <CategoryFilter selected={category} onSelect={setCategory} />
      </View>

      {sessionsQuery.isLoading ? (
        <LoadingState message="Loading tutoring sessions..." />
      ) : sessionsQuery.isError ? (
        <ErrorState
          title="Could not load sessions"
          message="We could not fetch the tutoring sessions. Check your connection and try again."
          onRetry={() => sessionsQuery.refetch()}
        />
      ) : (
        <FlatList
          data={filteredSessions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={4}
          maxToRenderPerBatch={5}
          windowSize={7}
          removeClippedSubviews
          ListHeaderComponent={
            <Text style={styles.resultCount}>
              {filteredSessions.length}{' '}
              {pluralize(filteredSessions.length, 'session')} found
            </Text>
          }
          ListEmptyComponent={
            hasActiveFilters ? (
              <EmptyState
                icon="search-outline"
                title="No sessions found"
                message="No tutoring sessions match your search or category. Try another subject, tutor or category."
                actionLabel="Clear filters"
                onAction={resetFilters}
              />
            ) : (
              <EmptyState
                icon="calendar-outline"
                title="No sessions yet"
                message="New tutoring sessions will appear here when tutors post them."
                actionLabel="Refresh"
                onAction={() => sessionsQuery.refetch()}
              />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={sessionsQuery.isRefetching}
              onRefresh={() => {
                void sessionsQuery.refetch();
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
    paddingBottom: spacing.xs,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.title,
  },
  subtitle: {
    ...typography.bodyMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  searchWrap: {
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  resultCount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    letterSpacing: 0.2,
  },
});
