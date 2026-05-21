/**
 * Cross-platform alerts. On web, RN Alert only supports one button — use confirm() for yes/no.
 */
import { Alert, Platform } from 'react-native';

export function confirmAction(
  title: string,
  message: string,
  onConfirm: () => void | Promise<void>,
  options?: { confirmLabel?: string; destructive?: boolean },
): void {
  const confirmLabel = options?.confirmLabel ?? 'OK';
  if (Platform.OS === 'web') {
    if (typeof globalThis.confirm === 'function' && globalThis.confirm(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: confirmLabel,
      style: options?.destructive ? 'destructive' : 'default',
      onPress: () => void onConfirm(),
    },
  ]);
}

export function showMessage(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof globalThis.alert === 'function') globalThis.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}
