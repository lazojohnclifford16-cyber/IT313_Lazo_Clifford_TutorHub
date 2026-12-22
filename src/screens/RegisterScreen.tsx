import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { useAuth } from '../hooks/useAuth';
import type { AuthStackParamList } from '../navigation/types';
import { getErrorMessage } from '../services/errors';
import { colors, radius, shadows, spacing, typography } from '../theme';
import {
  hasErrors,
  validateRegisterForm,
  type FormErrors,
  type RegisterFormValues,
} from '../utils/validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { signUp } = useAuth();
  const [values, setValues] = useState<RegisterFormValues>({
    fullName: '',
    email: '',
    studentNumber: '',
    program: '',
    yearLevel: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FormErrors<RegisterFormValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: keyof RegisterFormValues, text: string) => {
    setValues((prev) => ({ ...prev, [field]: text }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleRegister = async () => {
    const nextErrors = validateRegisterForm(values);
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);
    try {
      await signUp({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        studentNumber: values.studentNumber.trim(),
        program: values.program.trim(),
        yearLevel: Number(values.yearLevel),
        password: values.password,
      });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Registration failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back to login"
            onPress={() => navigation.goBack()}
            style={styles.backRow}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
            <Text style={styles.backText}>Back to login</Text>
          </Pressable>

          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>
            Join TutorHub to book peer tutoring sessions on campus.
          </Text>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>STUDENT INFORMATION</Text>
            <AppInput
              label="Full name"
              icon="person-outline"
              value={values.fullName}
              onChangeText={(text) => updateField('fullName', text)}
              placeholder="Juan Dela Cruz"
              autoCapitalize="words"
              error={errors.fullName}
              testID="register-fullname-input"
            />
            <AppInput
              label="Student ID number"
              icon="id-card-outline"
              value={values.studentNumber}
              onChangeText={(text) => updateField('studentNumber', text)}
              placeholder="2024-00123"
              autoCapitalize="characters"
              autoCorrect={false}
              error={errors.studentNumber}
              hint="Used by tutors to verify your booking."
              testID="register-studentnumber-input"
            />
            <AppInput
              label="Program"
              icon="book-outline"
              value={values.program}
              onChangeText={(text) => updateField('program', text)}
              placeholder="BS Computer Science"
              autoCapitalize="words"
              error={errors.program}
              testID="register-program-input"
            />
            <AppInput
              label="Year level"
              icon="school-outline"
              value={values.yearLevel}
              onChangeText={(text) => updateField('yearLevel', text)}
              placeholder="1 to 6"
              keyboardType="number-pad"
              maxLength={1}
              error={errors.yearLevel}
              testID="register-yearlevel-input"
            />

            <Text style={[styles.sectionLabel, styles.sectionSpacing]}>ACCOUNT DETAILS</Text>
            <AppInput
              label="Email address"
              icon="mail-outline"
              value={values.email}
              onChangeText={(text) => updateField('email', text)}
              placeholder="student@university.edu"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={errors.email}
              testID="register-email-input"
            />
            <AppInput
              label="Password"
              icon="lock-closed-outline"
              value={values.password}
              onChangeText={(text) => updateField('password', text)}
              placeholder="At least 8 characters"
              secureTextEntry
              autoCapitalize="none"
              error={errors.password}
              hint="Use at least 8 characters with one letter and one number."
              testID="register-password-input"
            />
            <AppInput
              label="Confirm password"
              icon="lock-closed-outline"
              value={values.confirmPassword}
              onChangeText={(text) => updateField('confirmPassword', text)}
              placeholder="Type your password again"
              secureTextEntry
              autoCapitalize="none"
              error={errors.confirmPassword}
              onSubmitEditing={handleRegister}
              returnKeyType="go"
              testID="register-confirmpassword-input"
            />

            {formError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <AppButton
              title="Create account"
              icon="person-add-outline"
              onPress={handleRegister}
              loading={submitting}
              testID="register-submit-button"
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('Login')}
              hitSlop={8}
            >
              <Text style={styles.link}>Log in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.xxl,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xl,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.bodyMuted,
    marginBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 1,
    marginBottom: spacing.md,
  },
  sectionSpacing: {
    marginTop: spacing.sm,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xxl,
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  link: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
});
