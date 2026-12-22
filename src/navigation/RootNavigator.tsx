import React, { useEffect } from 'react';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import * as SplashScreenNative from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../hooks/useAuth';
import { SplashScreen } from '../screens/SplashScreen';
import { colors } from '../theme';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.accent,
  },
};

/**
 * Picks the right flow from auth state:
 * initializing -> Splash, logged out -> Auth stack, logged in -> Main stack.
 */
export function RootNavigator() {
  const { user, initialized } = useAuth();

  useEffect(() => {
    if (initialized) {
      SplashScreenNative.hideAsync().catch(() => undefined);
    }
  }, [initialized]);

  if (!initialized) {
    return (
      <>
        <StatusBar style="light" />
        <SplashScreen />
      </>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style={user ? 'dark' : 'dark'} />
      {user ? <MainNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
