/**
 * app/profile/edit.tsx — Edit profile (mirrors bomnousshop.vercel.app/profile.html)
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiError, type User } from '@/lib/api';
import { refreshAuthUserFromServer, useAuth } from '@/lib/auth';
import { NC_CITIES } from '@/lib/marketplace';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
};

const BIO_MAX = 150;

export default function EditProfileScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let u: User;
      try {
        u = await api.getCurrentUser();
      } catch {
        u = await api.getMyProfile();
      }
      setFullName(String(u.full_name ?? ''));
      setUsername(String(u.username ?? ''));
      setEmail(String(u.email ?? ''));
      setPhone(String(u.phone ?? ''));
      setCity(String(u.city ?? ''));
      setBio(String(u.bio ?? ''));
    } catch (e) {
      Alert.alert('Could not load profile', e instanceof ApiError ? e.message : 'Try again.');
      router.back();
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (auth.status === 'authenticated') void load();
    else if (auth.status === 'unauthenticated') router.replace('/auth/login' as never);
  }, [auth.status, load, router]);

  async function save() {
    if (!username.trim() || !email.trim()) {
      Alert.alert('Required fields', 'Username and email are required.');
      return;
    }
    setSaving(true);
    try {
      await api.updateMyProfile({
        full_name: fullName.trim() || null,
        username: username.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        city: city || null,
        bio: bio.trim().slice(0, BIO_MAX) || null,
      });
      await refreshAuthUserFromServer();
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        router.back();
      }, 1200);
    } catch (e) {
      Alert.alert('Save failed', e instanceof ApiError ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Ionicons name="chevron-back" size={26} color={COLORS.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit profile</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>
            Update how you appear on Bomnous. Your email stays private to your account.
          </Text>

          <Field label="Full name" value={fullName} onChangeText={setFullName} />
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

          <Text style={styles.label}>City</Text>
          <View style={styles.chipWrap}>
            {NC_CITIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCity(c)}
                style={[styles.chip, city === c && styles.chipActive]}
              >
                <Text style={[styles.chipText, city === c && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            ))}
          </View>

          <Field
            label={`Bio (${bio.length}/${BIO_MAX})`}
            value={bio}
            onChangeText={(t) => setBio(t.slice(0, BIO_MAX))}
            multiline
          />

          <Pressable
            onPress={save}
            disabled={saving}
            style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.9 }, saving && { opacity: 0.6 }]}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save changes</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {savedToast ? (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>Profile updated! ✨</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor="#666"
        style={[styles.input, multiline && styles.inputMulti]}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  scroll: { padding: 20, paddingBottom: 40 },
  intro: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 20 },
  field: { marginBottom: 16 },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 15,
  },
  inputMulti: { minHeight: 88, textAlignVertical: 'top' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: '#1a1030' },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: COLORS.text },
  saveBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  toast: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  toastText: { color: COLORS.text, fontWeight: '700' },
});
