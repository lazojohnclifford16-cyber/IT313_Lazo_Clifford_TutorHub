import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const REMINDER_CHANNEL_ID = 'session-reminders';
export const REMINDER_LEAD_MINUTES = 30;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export interface ReminderResult {
  notificationId: string;
  triggerAt: string;
}

/** Creates the Android channel (required before the permission prompt) and requests permission. */
export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Session reminders',
      description: 'Reminders before your booked tutoring sessions start.',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1E3A8A',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Schedules a local reminder 30 minutes before the session starts.
 * Returns null when permission is denied, the platform does not support it,
 * or the reminder time has already passed.
 */
export async function scheduleSessionReminder(params: {
  sessionId: string;
  sessionTitle: string;
  locationName: string;
  room: string;
  scheduleStart: string;
}): Promise<ReminderResult | null> {
  const granted = await ensureNotificationPermissions();
  if (!granted) return null;

  const startMs = new Date(params.scheduleStart).getTime();
  const triggerMs = startMs - REMINDER_LEAD_MINUTES * 60_000;
  if (Number.isNaN(triggerMs) || triggerMs <= Date.now() + 1000) {
    return null;
  }

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'TutorHub session reminder',
      body: `${params.sessionTitle} starts in ${REMINDER_LEAD_MINUTES} minutes at ${params.locationName}, ${params.room}.`,
      data: { sessionId: params.sessionId },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(triggerMs),
      channelId: REMINDER_CHANNEL_ID,
    },
  });

  return { notificationId, triggerAt: new Date(triggerMs).toISOString() };
}

export async function cancelScheduledReminder(notificationId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // The reminder may already have fired or been removed by the OS.
  }
}
