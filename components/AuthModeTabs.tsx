/**
 * Sign in / Create account switcher — matches bomnousshop.vercel.app auth UX.
 */
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const COLORS = {
  surface: '#141414',
  border: '#1f1f1f',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
};

export function AuthModeTabs({ active }: { active: 'login' | 'register' }) {
  const router = useRouter();
  return (
    <View style={styles.modeTabs}>
      <Pressable
        onPress={() => active !== 'login' && router.replace('/auth/login' as never)}
        style={[styles.modeTab, active === 'login' && styles.modeTabActive]}
      >
        <Text style={[styles.modeTabText, active === 'login' && styles.modeTabTextActive]}>
          Sign in
        </Text>
      </Pressable>
      <Pressable
        onPress={() => active !== 'register' && router.replace('/auth/register' as never)}
        style={[styles.modeTab, active === 'register' && styles.modeTabActive]}
      >
        <Text style={[styles.modeTabText, active === 'register' && styles.modeTabTextActive]}>
          Create account
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    marginBottom: 24,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: COLORS.primary,
  },
  modeTabText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: '#ffffff',
  },
});
