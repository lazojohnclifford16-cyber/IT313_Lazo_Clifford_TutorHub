import { Alert, Platform } from 'react-native';

/**
 * Cross-platform confirmation dialog.
 * Native uses Alert.alert with Cancel/Confirm buttons. Web uses window.confirm
 * because Alert.alert does not show action buttons on web.
 */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
): void {
  if (Platform.OS === 'web') {
    const webConfirm = (globalThis as { confirm?: (text: string) => boolean }).confirm;
    if (typeof webConfirm === 'function' && webConfirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Keep it', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
