import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface ScheduledReminder {
  notificationId: string;
  triggerAt: string;
}

interface ReminderState {
  /** sessionId -> scheduled local notification */
  reminders: Record<string, ScheduledReminder>;
  addReminder: (sessionId: string, reminder: ScheduledReminder) => void;
  removeReminder: (sessionId: string) => void;
}

/**
 * Keeps track of local reminders scheduled on this device, persisted with
 * AsyncStorage, so a student can cancel a reminder before the session changes.
 */
export const useReminderStore = create<ReminderState>()(
  persist(
    (set) => ({
      reminders: {},
      addReminder: (sessionId, reminder) =>
        set((state) => ({ reminders: { ...state.reminders, [sessionId]: reminder } })),
      removeReminder: (sessionId) =>
        set((state) => {
          const next = { ...state.reminders };
          delete next[sessionId];
          return { reminders: next };
        }),
    }),
    {
      name: 'tutorhub:reminders',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
