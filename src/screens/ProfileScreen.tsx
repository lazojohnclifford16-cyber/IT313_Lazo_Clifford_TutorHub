import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { Avatar } from '../components/Avatar';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useAuth, usingLiveBackend } from '../hooks/useAuth';
import { useProfile, useUpdateProfile } from '../hooks/useProfile';
import type { MainStackParamList, MainTabParamList } from '../navigation/types';
import { getErrorMessage } from '../services/errors';
import { uploadAvatar } from '../services/profileService';
import { colors, radius, shadows, spacing, typography } from '../theme';
import { confirmAction } from '../utils/confirm';
import {
  hasErrors,
  validateProfileForm,
  type FormErrors,
  type ProfileFormValues,
} from '../utils/validation';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<MainStackParamList>
>;

interface Feedback {
  tone: 'success' | 'error';
  text: string;
}

export function ProfileScreen(_props: Props) {
  const { user, signOut } = useAuth();
  const profileQuery = useProfile(user?.id);
  const updateProfile = useUpdateProfile(user?.id);
  const profile = profileQuery.data;

  const [fullName, setFullName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [program, setProgram] = useState('');
  const [yearLevel, setYearLevel] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [pendingAvatarBase64, setPendingAvatarBase64] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors<ProfileFormValues>>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [picking, setPicking] = useState<'gallery' | 'camera' | null>(null);

  // Fill the form when the profile first loads. Later refetches keep the student's edits.
  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name);
    setStudentNumber(profile.student_id);
    setProgram(profile.course);
    setYearLevel(String(profile.year_level));
    setAvatarUri(profile.avatar_url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  const applyPickedImage = (asset: ImagePicker.ImagePickerAsset) => {
    const dataUri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
    setAvatarUri(dataUri);
    setPendingAvatarBase64(asset.base64 ?? null);
    setFeedback({
      tone: 'success',
      text: 'Photo selected. Press "Save changes" to keep it on your profile.',
    });
  };

  const pickFromGallery = async () => {
    setFeedback(null);
    setPicking('gallery');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFeedback({
          tone: 'error',
          text: 'Photo library permission is needed to choose a profile photo.',
        });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        applyPickedImage(result.assets[0]);
      }
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: getErrorMessage(error, 'Could not open your photo gallery.'),
      });
    } finally {
      setPicking(null);
    }
  };

  const takePhoto = async () => {
    setFeedback(null);
    setPicking('camera');
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setFeedback({
          tone: 'error',
          text: 'Camera permission is needed to take a profile photo.',
        });
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        applyPickedImage(result.assets[0]);
      }
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: getErrorMessage(error, 'Could not open the camera on this device.'),
      });
    } finally {
      setPicking(null);
    }
  };

  const handleSave = async () => {
    const values: ProfileFormValues = { fullName, studentNumber, program, yearLevel };
    const nextErrors = validateProfileForm(values);
    setErrors(nextErrors);
    setFeedback(null);
    if (hasErrors(nextErrors)) return;

    try {
      // New photos are uploaded to Supabase Storage before the profile is saved.
      let avatarUrl = avatarUri;
      if (pendingAvatarBase64 && user) {
        avatarUrl = await uploadAvatar(user.id, pendingAvatarBase64);
        setAvatarUri(avatarUrl);
        setPendingAvatarBase64(null);
      }
      await updateProfile.mutateAsync({
        full_name: values.fullName.trim(),
        student_id: values.studentNumber.trim(),
        course: values.program.trim(),
        year_level: Number(values.yearLevel),
        avatar_url: avatarUrl,
      });
      setFeedback({ tone: 'success', text: 'Profile saved successfully.' });
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: getErrorMessage(error, 'Could not save your profile.'),
      });
    }
  };

  const handleLogout = () => {
    confirmAction(
      'Log out',
      'Are you sure you want to log out of TutorHub?',
      'Log out',
      () => {
        signOut().catch(() => undefined);
      },
    );
  };

  if (profileQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading your profile..." />
      </SafeAreaView>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ErrorState
          title="Could not load profile"
          message="We could not fetch your student profile. Check your connection and try again."
          onRetry={() => profileQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const displayName = fullName.trim() || user?.email || 'Student';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.greeting}>YOUR ACCOUNT</Text>
          <Text style={styles.title}>Profile</Text>
          <Text style={styles.subtitle}>Manage your student information and photo.</Text>

          <View style={styles.avatarCard}>
            <View style={styles.avatarRing}>
              <Avatar name={displayName} uri={avatarUri} size={96} />
            </View>
            <View style={styles.avatarButtons}>
              <AppButton
                title="Gallery"
                icon="images-outline"
                variant="secondary"
                compact
                fullWidth={false}
                loading={picking === 'gallery'}
                onPress={pickFromGallery}
                style={styles.avatarButton}
                testID="profile-gallery-button"
              />
              <AppButton
                title="Camera"
                icon="camera-outline"
                variant="secondary"
                compact
                fullWidth={false}
                loading={picking === 'camera'}
                onPress={takePhoto}
                style={styles.avatarButton}
                testID="profile-camera-button"
              />
            </View>
            <View style={styles.backendTag}>
              <Ionicons
                name={usingLiveBackend ? 'cloud-done-outline' : 'phone-portrait-outline'}
                size={13}
                color={colors.textSecondary}
              />
              <Text style={styles.backendTagText}>
                {usingLiveBackend ? 'Connected to Supabase' : 'Demo mode (saved on this device)'}
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionLabel}>STUDENT INFORMATION</Text>
            <AppInput
              label="Full name"
              icon="person-outline"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Juan Dela Cruz"
              autoCapitalize="words"
              error={errors.fullName}
              testID="profile-fullname-input"
            />
            <AppInput
              label="Student ID number"
              icon="id-card-outline"
              value={studentNumber}
              onChangeText={setStudentNumber}
              placeholder="2024-00123"
              autoCapitalize="characters"
              autoCorrect={false}
              error={errors.studentNumber}
              testID="profile-studentnumber-input"
            />
            <AppInput
              label="Program"
              icon="book-outline"
              value={program}
              onChangeText={setProgram}
              placeholder="BS Computer Science"
              autoCapitalize="words"
              error={errors.program}
              testID="profile-program-input"
            />
            <AppInput
              label="Year level"
              icon="school-outline"
              value={yearLevel}
              onChangeText={setYearLevel}
              placeholder="1 to 6"
              keyboardType="number-pad"
              maxLength={1}
              error={errors.yearLevel}
              testID="profile-yearlevel-input"
            />

            <View style={styles.emailRow}>
              <Ionicons name="mail-outline" size={17} color={colors.textMuted} />
              <View style={styles.emailBody}>
                <Text style={styles.emailLabel}>Email address</Text>
                <Text style={styles.emailValue}>{profile.email || user?.email}</Text>
              </View>
            </View>

            {feedback ? (
              <View
                style={[
                  styles.feedback,
                  {
                    backgroundColor:
                      feedback.tone === 'success' ? colors.successSoft : colors.dangerSoft,
                  },
                ]}
              >
                <Ionicons
                  name={
                    feedback.tone === 'success'
                      ? 'checkmark-circle-outline'
                      : 'alert-circle-outline'
                  }
                  size={17}
                  color={feedback.tone === 'success' ? '#166534' : colors.danger}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    { color: feedback.tone === 'success' ? '#166534' : colors.danger },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            ) : null}

            <AppButton
              title="Save changes"
              icon="save-outline"
              loading={updateProfile.isPending}
              onPress={handleSave}
              testID="profile-save-button"
            />
          </View>

          <AppButton
            title="Log out"
            icon="log-out-outline"
            variant="danger"
            onPress={handleLogout}
            style={styles.logoutButton}
            testID="profile-logout-button"
          />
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
    padding: spacing.xl,
    paddingBottom: spacing.huge,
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
    marginBottom: spacing.lg,
  },
  avatarCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  avatarRing: {
    padding: 4,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.primarySoft,
    marginBottom: spacing.lg,
  },
  avatarButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  avatarButton: {
    minWidth: 120,
  },
  backendTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  backendTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  formCard: {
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
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  emailBody: {
    flex: 1,
  },
  emailLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  emailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginTop: 2,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  logoutButton: {
    marginTop: spacing.lg,
  },
});
