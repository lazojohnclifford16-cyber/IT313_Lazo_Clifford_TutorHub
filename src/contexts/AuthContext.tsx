import React, { createContext, useContext, useEffect } from 'react';
import { subscribeToAuthChanges } from '../services/authService';
import { isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from '../stores/authStore';
import type { AuthUser, LoginInput, RegisterInput } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  initialized: boolean;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Restores the saved session once on app start and keeps the auth store
 * aligned with Supabase auth events. Screens read auth through useAuth().
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const signIn = useAuthStore((state) => state.signIn);
  const signUp = useAuthStore((state) => state.signUp);
  const signOut = useAuthStore((state) => state.signOut);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    let mounted = true;
    useAuthStore.getState().initialize();

    const unsubscribe = subscribeToAuthChanges((nextUser) => {
      if (mounted) setUser(nextUser);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, initialized, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}

export function useCurrentUserId(): string | undefined {
  return useAuth().user?.id;
}

/** True when the app runs on Supabase; false when it uses the local demo store. */
export const usingLiveBackend = isSupabaseConfigured;
