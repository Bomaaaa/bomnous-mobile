/**
 * app/auth/login.tsx — LOGIN MODAL (Screen 2a)
 * -----------------------------------------------------------------------------
 * Slides up from the bottom of the app whenever the user needs to be signed
 * in (tapping the Profile tab, "Save to wishlist", "Add to bag", etc.).
 *
 * The screen has three jobs:
 *   1. Take the user's email + password and validate them in the phone
 *      BEFORE sending anything to the server (no point pinging Railway
 *      with an empty field).
 *   2. Call lib/auth's login() (POST /auth/login, profile fetch if needed).
 *      Persist the JWT to AsyncStorage under key "bomnous.jwt"
 *      (TOKEN_STORAGE_KEY), show a short "Welcome back! 🎉" toast for 1.5s,
 *      then router.replace('/(tabs)').
 *   3. Give the user clear feedback at every step — loading spinner on the
 *      button while signing in, friendly error banner on failure, and an
 *      easy path to the Register screen if they don't have an account yet.
 *
 * Design notes:
 *   - The whole screen is a modal, so we draw our own header (BOMNOUS
 *     wordmark + close button). This feels much more on-brand than the
 *     default platform title bar.
 *   - Inputs are dark with a thin border. The border turns purple when the
 *     field is focused — a subtle, premium way to show focus state.
 *   - The primary "Sign in" button uses the brand purple, but ONLY when the
 *     form is valid. Otherwise it's muted, telling the user "fill this in".
 */

import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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

import { AuthModeTabs } from '@/components/AuthModeTabs';
import { TOKEN_STORAGE_KEY } from '@/lib/api';
import { describeAuthError, login } from '@/lib/auth';
import { validateEmail, validatePassword } from '@/lib/validators';

// Shared visual tokens. Duplicated across auth screens on purpose for now —
// we'll extract them to a real theme module once a third screen needs them.
const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  borderFocus: '#7C3AED',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  placeholder: '#5b5b5b',
  primary: '#7C3AED',
  primaryDisabled: '#2a1d49',
  danger: '#ef4444',
  dangerBg: '#2a1212',
};

const SUCCESS_TOAST_MS = 1500;

export default function LoginScreen() {
  const router = useRouter();
  const successNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Form state. Kept as separate useState calls (rather than one big object)
  // because each field changes independently and React deals better with
  // primitive state for performance.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Network state.
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  // Focus state — drives the purple border on the currently-focused field.
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const isValid = useMemo(
    () => !validateEmail(email.trim()) && !validatePassword(password),
    [email, password],
  );

  function blurValidate(field: 'email' | 'password') {
    if (field === 'email') {
      const err = validateEmail(email.trim());
      setFieldErrors((prev) => err ? { ...prev, email: err } : { ...prev, email: undefined });
    }
    if (field === 'password') {
      const err = validatePassword(password);
      setFieldErrors((prev) => err ? { ...prev, password: err } : { ...prev, password: undefined });
    }
  }

  useEffect(() => {
    return () => {
      if (successNavTimeoutRef.current) {
        clearTimeout(successNavTimeoutRef.current);
        successNavTimeoutRef.current = null;
      }
    };
  }, []);

  async function handleSubmit() {
    const emailErr = validateEmail(email.trim());
    const passErr = validatePassword(password);
    if (emailErr || passErr) {
      setFieldErrors({ email: emailErr ?? undefined, password: passErr ?? undefined });
      return;
    }
    if (submitting || showSuccessToast) return;
    if (successNavTimeoutRef.current) {
      clearTimeout(successNavTimeoutRef.current);
      successNavTimeoutRef.current = null;
    }
    setSubmitting(true);
    setError(null);
    try {
      const authState = await login(email, password);
      if (!authState.token) {
        setError('Sign-in succeeded but no token was returned. Please try again.');
        return;
      }
      // Explicit write: TOKEN_STORAGE_KEY is 'bomnous.jwt' (see lib/api.ts).
      // login() already called setAuthToken; I await this too so "persist then
      // celebrate then navigate" order is obvious and the key name appears here.
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, authState.token);
      // Brief toast so the user sees positive feedback before we replace away.
      setShowSuccessToast(true);
      successNavTimeoutRef.current = setTimeout(() => {
        successNavTimeoutRef.current = null;
        setShowSuccessToast(false);
        router.replace('/(tabs)' as never);
      }, SUCCESS_TOAST_MS);
    } catch (err) {
      setError(describeAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    // KeyboardAvoidingView slides the form up when the keyboard appears so
    // the focused input is never hidden behind it. The iOS/Android keyboards
    // behave differently, so we use the right `behavior` for each platform.
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Custom modal header — wordmark on the left, close button on the right. */}
        <View style={styles.header}>
          <Text style={styles.brand}>BOMNOUS</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [
              styles.closeBtn,
              pressed && styles.closeBtnPressed,
            ]}
          >
            <Ionicons name="close" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Title block */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to save favourites, manage a seller shop, and pick up where you left off.
            </Text>
          </View>

          <AuthModeTabs active="login" />

          {/* Form fields */}
          <View style={styles.form}>
            <FieldLabel>Email</FieldLabel>
            <TextInput
              value={email}
              onChangeText={(t) => { setEmail(t); setFieldErrors((p) => ({ ...p, email: undefined })); }}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              editable={!submitting && !showSuccessToast}
              onFocus={() => setFocusedField('email')}
              onBlur={() => { setFocusedField(null); blurValidate('email'); }}
              style={[
                styles.input,
                focusedField === 'email' && styles.inputFocused,
                fieldErrors.email ? styles.inputError : null,
              ]}
            />
            {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}

            <View style={styles.fieldSpacer} />

            <FieldLabel>Password</FieldLabel>
            <View
              style={[
                styles.passwordWrap,
                focusedField === 'password' && styles.inputFocused,
              ]}
            >
              <TextInput
                value={password}
                onChangeText={(t) => { setPassword(t); setFieldErrors((p) => ({ ...p, password: undefined })); }}
                placeholder="At least 8 characters"
                placeholderTextColor={COLORS.placeholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
                editable={!submitting && !showSuccessToast}
                onFocus={() => setFocusedField('password')}
                onBlur={() => { setFocusedField(null); blurValidate('password'); }}
                style={styles.passwordInput}
              />
              {/* Show/hide toggle. Eye-off means the password is currently
                  visible; eye-on means it's hidden. */}
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={10}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textMuted}
                />
              </Pressable>
            </View>

            {fieldErrors.password ? <Text style={[styles.fieldError, { marginTop: 6 }]}>{fieldErrors.password}</Text> : null}

            {/* Error banner — only renders if there's an error to show. */}
            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={COLORS.danger}
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Primary action */}
            <Pressable
              onPress={handleSubmit}
              disabled={!isValid || submitting || showSuccessToast}
              style={({ pressed }) => [
                styles.primaryBtn,
                (!isValid || submitting || showSuccessToast) &&
                  styles.primaryBtnDisabled,
                pressed &&
                  isValid &&
                  !submitting &&
                  !showSuccessToast &&
                  styles.primaryBtnPressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Sign in</Text>
              )}
            </Pressable>
          </View>

          {/* Footer link to the sign-up flow. `router.replace` (not push) so
              the user doesn't end up with login → register → login in their
              back stack. */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>New to Bomnous?</Text>
            <Pressable
              onPress={() => router.replace('/auth/register' as never)}
              hitSlop={8}
            >
              <Text style={styles.footerLink}>Create an account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>

      {showSuccessToast ? (
        <View style={styles.toastOverlay} pointerEvents="none">
          <View style={styles.toast}>
            <Text style={styles.toastText}>Welcome back! 🎉</Text>
          </View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

// -----------------------------------------------------------------------------
// Small subcomponents
// -----------------------------------------------------------------------------

/** A consistent label component for every form field. */
function FieldLabel({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

// -----------------------------------------------------------------------------
// Styles
// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.bg },
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 3,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  closeBtnPressed: { opacity: 0.6 },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 32,
    flexGrow: 1,
  },

  titleBlock: { marginBottom: 28 },
  title: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },

  form: {},
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  fieldSpacer: { height: 16 },

  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
  },
  // Container for the password input + eye button.
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: COLORS.text,
    fontSize: 15,
  },
  eyeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  // The focus state — purple border, applied to either the plain input or
  // the password wrapper depending on which field is active.
  inputFocused: {
    borderColor: COLORS.borderFocus,
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  fieldError: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },

  errorBanner: {
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3a1a1a',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    flex: 1,
  },

  primaryBtn: {
    marginTop: 24,
    height: 52,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: { backgroundColor: COLORS.primaryDisabled },
  primaryBtnPressed: { opacity: 0.9 },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.4,
  },

  footer: {
    marginTop: 32,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  footerText: { color: COLORS.textMuted, fontSize: 13 },
  footerLink: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },

  toastOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 56,
    zIndex: 1000,
  },
  toast: {
    backgroundColor: 'rgba(20, 20, 20, 0.95)',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  toastText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
