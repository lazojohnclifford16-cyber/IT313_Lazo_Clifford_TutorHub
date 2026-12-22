import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';

/** Shown while the saved session is restored on app start. */
export function SplashScreen() {
  return (
    <View style={styles.container} testID="splash-screen">
      <View style={styles.logoCircle}>
        <Ionicons name="school" size={46} color={colors.textOnPrimary} />
      </View>
      <Text style={styles.title}>TutorHub</Text>
      <Text style={styles.tagline}>Campus peer tutoring, made simple.</Text>
      <ActivityIndicator color={colors.accent} size="small" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    padding: spacing.xxl,
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.textOnPrimary,
    letterSpacing: -0.8,
  },
  tagline: {
    marginTop: spacing.sm,
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  loader: {
    marginTop: spacing.xxl,
  },
});
