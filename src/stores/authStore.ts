import { create } from 'zustand';
import * as authService from '../services/authService';
import type { AuthUser, LoginInput, RegisterInput } from '../types';

interface AuthState {
  /** Signed-in user, or null when logged out. */
  user: AuthUser | null;
  /** True until the saved session has been restored on app start. */
  initialized: boolean;
  initialize: () => Promise<void>;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

/**
 * Global authentication state. Sessions persist through AsyncStorage:
 * Supabase stores its own session, and demo mode stores the current user id.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initialized: false,

  initialize: async () => {
    try {
      const user = await authService.getCurrentUser();
      set({ user, initialized: true });
    } catch {
      set({ user: null, initialized: true });
    }
  },

  signIn: async (input) => {
    const user = await authService.signIn(input);
    set({ user });
  },

  signUp: async (input) => {
    const user = await authService.signUp(input);
    set({ user });
  },

  signOut: async () => {
    await authService.signOut();
    set({ user: null });
  },

  setUser: (user) => set({ user }),
}));
