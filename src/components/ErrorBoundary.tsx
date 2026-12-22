import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography } from '../theme';
import { AppButton } from './AppButton';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Catches unexpected render errors anywhere in the tree and shows a
 * friendly fallback instead of a blank screen. "Try again" resets the tree.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error): void {
    if (__DEV__) {
      console.error('TutorHub ErrorBoundary caught an error:', error);
    }
  }

  handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <Ionicons name="warning-outline" size={34} color={colors.danger} />
        </View>
        <Text style={styles.title}>Unexpected error</Text>
        <Text style={styles.message}>
          TutorHub hit an unexpected problem and stopped this screen from loading.
        </Text>
        {__DEV__ && this.state.message ? (
          <Text style={styles.detail}>{this.state.message}</Text>
        ) : null}
        <AppButton
          title="Reload screen"
          onPress={this.handleReset}
          icon="refresh"
          style={styles.button}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.background,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  message: {
    ...typography.bodyMuted,
    textAlign: 'center',
    maxWidth: 300,
  },
  detail: {
    marginTop: spacing.md,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  button: {
    marginTop: spacing.xl,
    alignSelf: 'center',
  },
});
