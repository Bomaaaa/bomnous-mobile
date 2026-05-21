/**
 * app/auth/register.tsx — REGISTER MODAL (Screen 2b)
 * -----------------------------------------------------------------------------
 * The sister screen to login.tsx. Same modal presentation, same dark visual
 * style. Collects exactly the four fields the FastAPI backend expects:
 *
 *     POST /auth/register
 *     { "username", "email", "password", "role" }
 *
 * Account type (Buyer or Seller) matches the web sign-up at bomnousshop.vercel.app.
 * The chosen role is sent as `role` on POST /auth/register.
 *
 * On success (fashion e-commerce best practice):
 *   1. Create account + auto sign-in (JWT via /register or follow-up /login).
 *   2. Show a brief branded success moment (not a blocking system alert).
 *   3. Auto-navigate into the app — home for buyers, seller dashboard for sellers.
 *   Only if no token is returned do we send the user to Sign in.
 *
 * Why a separate "Confirm password" field exists:
 *   The password field is masked, so the user can't see what they typed.
 *   A small typo can lock them out of an account they just made. Asking
 *   them to type it twice catches that almost for free.
 */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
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
import { AuthSuccessCelebration } from '@/components/AuthSuccessCelebration';
import { ApiError } from '@/lib/api';
import { describeAuthError, register } from '@/lib/auth';

/** How long the success moment stays before auto-navigation. */
const SUCCESS_CELEBRATION_MS = 2000;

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Usernames: 3–20 characters, letters/digits/underscore only. Conservative
// rules that match what the backend will most likely accept — no spaces,
// no punctuation that could collide with URL paths or @-mentions.
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
const MIN_PASSWORD_LENGTH = 6;

type AccountRole = 'buyer' | 'seller';

type Field = 'username' | 'email' | 'password' | 'confirm' | null;
type FieldKey = 'username' | 'email' | 'password' | 'confirm';

function mapRegisterApiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) {
      return 'This email is already registered. Try logging in instead.';
    }
    const msg = (err.message || '').toLowerCase();
    if (
      err.status === 422 &&
      (msg.includes('already') || msg.includes('exists')) &&
      (msg.includes('email') || msg.includes('user'))
    ) {
      return 'This email is already registered. Try logging in instead.';
    }
  }
  return describeAuthError(err);
}

function parseInitialRole(raw: string | string[] | undefined): AccountRole {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === 'seller' ? 'seller' : 'buyer';
}

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();

  // Form state — one piece per field so React can re-render efficiently.
  const [accountType, setAccountType] = useState<AccountRole>(() =>
    parseInitialRole(params.role),
  );
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldKey, string>>
  >({});
  const [focused, setFocused] = useState<Field>(null);
  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navTimeoutRef.current) clearTimeout(navTimeoutRef.current);
    };
  }, []);

  const clearFieldError = (key: FieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Validity gate — each rule is named so the disabled-button state could
  // later be enhanced with a tooltip telling the user WHICH rule failed.
  const validity = useMemo(() => {
    const usernameOk = USERNAME_REGEX.test(username.trim());
    const emailOk = EMAIL_REGEX.test(email.trim());
    const passwordOk = password.length >= MIN_PASSWORD_LENGTH;
    const matchOk = password.length > 0 && password === confirm;
    return {
      usernameOk,
      emailOk,
      passwordOk,
      matchOk,
      all: usernameOk && emailOk && passwordOk && matchOk,
    };
  }, [username, email, password, confirm]);

  function finishRegistration(navigateTo: string, title: string, subtitle: string) {
    if (navTimeoutRef.current) clearTimeout(navTimeoutRef.current);
    setCelebration({ title, subtitle });
    navTimeoutRef.current = setTimeout(() => {
      navTimeoutRef.current = null;
      setCelebration(null);
      router.dismissAll();
      router.replace(navigateTo as never);
    }, SUCCESS_CELEBRATION_MS);
  }

  async function handleSubmit() {
    if (submitting || celebration) return;

    const trimmedUser = username.trim();
    const trimmedEmail = email.trim();
    const nextFieldErrors: Partial<Record<FieldKey, string>> = {};

    if (!trimmedUser) {
      nextFieldErrors.username = 'Username is required.';
    } else if (!validity.usernameOk) {
      nextFieldErrors.username =
        'Use 3–20 characters: letters, numbers, and underscores only.';
    }

    if (!trimmedEmail) {
      nextFieldErrors.email = 'Email is required.';
    } else if (!validity.emailOk) {
      nextFieldErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextFieldErrors.password = 'Password is required.';
    } else if (!validity.passwordOk) {
      nextFieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }

    if (!confirm) {
      nextFieldErrors.confirm = 'Please confirm your password.';
    } else if (password.length > 0 && !validity.matchOk) {
      nextFieldErrors.confirm = 'Passwords do not match.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError(null);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    setError(null);
    try {
      const authState = await register({
        username: trimmedUser,
        email: trimmedEmail,
        password,
        role: accountType,
      });
      if (!authState.token) {
        finishRegistration(
          '/auth/login',
          'Account created ✓',
          'Sign in with your email and password to continue.',
        );
        return;
      }

      const isSeller =
        accountType === 'seller' ||
        String(authState.user?.role ?? '').toLowerCase() === 'seller';

      if (isSeller) {
        finishRegistration(
          '/seller/onboarding',
          'Welcome, seller ✨',
          "Let's set up your shop for North Cyprus shoppers.",
        );
      } else {
        finishRegistration(
          '/(tabs)',
          "You're in! ✨",
          'Account created — discover North Cyprus fashion.',
        );
      }
    } catch (err) {
      setError(mapRegisterApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Branded modal header — BOMNOUS wordmark + custom close button. */}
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
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>
              Join as a buyer to shop local fashion, or as a seller to list your boutique on
              Bomnous.
            </Text>
          </View>

          <AuthModeTabs active="register" />

          <View style={styles.form}>
            {/* ---- Username --------------------------------------------- */}
            <FieldLabel>Username</FieldLabel>
            <TextInput
              value={username}
              onChangeText={(t) => {
                setUsername(t);
                clearFieldError('username');
                setError(null);
              }}
              placeholder="e.g. jane_doe"
              placeholderTextColor={COLORS.placeholder}
              // Usernames are case-insensitive on most platforms — we
              // disable auto-capitalisation so the user doesn't get a
              // surprise capital letter at the start.
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              maxLength={20}
              returnKeyType="next"
              editable={!submitting}
              onFocus={() => setFocused('username')}
              onBlur={() => setFocused(null)}
              style={[
                styles.input,
                focused === 'username' && styles.inputFocused,
                fieldErrors.username && styles.inputError,
                username.length > 0 &&
                  !validity.usernameOk &&
                  !fieldErrors.username &&
                  styles.inputMismatch,
              ]}
            />
            {fieldErrors.username ? (
              <Text style={styles.fieldError}>{fieldErrors.username}</Text>
            ) : username.length > 0 && !validity.usernameOk ? (
              <Text style={styles.helpText}>
                3–20 characters · letters, numbers and underscores only.
              </Text>
            ) : null}

            <View style={styles.fieldSpacer} />

            <FieldLabel>Account type</FieldLabel>
            <View style={styles.roleRow}>
              <RoleOption
                label="Buyer"
                description="Shop & save favourites"
                icon="bag-outline"
                selected={accountType === 'buyer'}
                onPress={() => setAccountType('buyer')}
                disabled={submitting}
              />
              <RoleOption
                label="Seller"
                description="List your shop"
                icon="storefront-outline"
                selected={accountType === 'seller'}
                onPress={() => setAccountType('seller')}
                disabled={submitting}
              />
            </View>

            <View style={styles.fieldSpacer} />

            {/* ---- Email ------------------------------------------------- */}
            <FieldLabel>Email</FieldLabel>
            <TextInput
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                clearFieldError('email');
                setError(null);
              }}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              editable={!submitting}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused(null)}
              style={[
                styles.input,
                focused === 'email' && styles.inputFocused,
                fieldErrors.email && styles.inputError,
              ]}
            />
            {fieldErrors.email ? (
              <Text style={styles.fieldError}>{fieldErrors.email}</Text>
            ) : null}

            <View style={styles.fieldSpacer} />

            {/* ---- Password --------------------------------------------- */}
            <FieldLabel>Password</FieldLabel>
            <View
              style={[
                styles.passwordWrap,
                focused === 'password' && styles.inputFocused,
                fieldErrors.password && styles.inputError,
              ]}
            >
              <TextInput
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  clearFieldError('password');
                  setError(null);
                }}
                placeholder="At least 6 characters"
                placeholderTextColor={COLORS.placeholder}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                // "password-new" tells the OS keychain "this is a brand new
                // password — feel free to suggest a strong one and save
                // it" rather than autofilling an old one.
                autoComplete="password-new"
                textContentType="newPassword"
                returnKeyType="next"
                editable={!submitting}
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused(null)}
                style={styles.passwordInput}
              />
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
            {fieldErrors.password ? (
              <Text style={styles.fieldError}>{fieldErrors.password}</Text>
            ) : null}

            <View style={styles.fieldSpacer} />

            {/* ---- Confirm password ------------------------------------- */}
            <FieldLabel>Confirm password</FieldLabel>
            <TextInput
              value={confirm}
              onChangeText={(t) => {
                setConfirm(t);
                clearFieldError('confirm');
                setError(null);
              }}
              placeholder="Type it again"
              placeholderTextColor={COLORS.placeholder}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              editable={!submitting}
              onFocus={() => setFocused('confirm')}
              onBlur={() => setFocused(null)}
              style={[
                styles.input,
                focused === 'confirm' && styles.inputFocused,
                fieldErrors.confirm && styles.inputError,
                confirm.length > 0 &&
                  !validity.matchOk &&
                  !fieldErrors.confirm &&
                  styles.inputMismatch,
              ]}
            />
            {fieldErrors.confirm ? (
              <Text style={styles.fieldError}>{fieldErrors.confirm}</Text>
            ) : confirm.length > 0 && !validity.matchOk ? (
              <Text style={styles.helpText}>Passwords don't match.</Text>
            ) : null}

            {/* Server / network error */}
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

            <Pressable
              onPress={handleSubmit}
              disabled={submitting || Boolean(celebration)}
              style={({ pressed }) => [
                styles.primaryBtn,
                (submitting || celebration) && styles.primaryBtnDisabled,
                pressed && !submitting && !celebration && styles.primaryBtnPressed,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Create account</Text>
              )}
            </Pressable>

            {/* Legal footnote — placeholder for the real Terms / Privacy
                URLs the marketplace publishes. */}
            <Text style={styles.legalText}>
              By signing up you agree to Bomnous Shops' Terms of Service
              and Privacy Policy.
            </Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable
              onPress={() => router.replace('/auth/login' as never)}
              hitSlop={8}
            >
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>

      <AuthSuccessCelebration
        visible={Boolean(celebration)}
        title={celebration?.title ?? ''}
        subtitle={celebration?.subtitle ?? ''}
      />
    </KeyboardAvoidingView>
  );
}

function RoleOption({
  label,
  description,
  icon,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  description: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.roleOption,
        selected && styles.roleOptionActive,
        pressed && !disabled && { opacity: 0.9 },
        disabled && { opacity: 0.6 },
      ]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={selected ? COLORS.primary : COLORS.textMuted}
      />
      <Text style={[styles.roleLabel, selected && styles.roleLabelActive]}>{label}</Text>
      <Text style={styles.roleDesc}>{description}</Text>
    </Pressable>
  );
}

function FieldLabel({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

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

  titleBlock: { marginBottom: 20 },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleOption: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  roleOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#1a1030',
  },
  roleLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },
  roleLabelActive: {
    color: COLORS.primary,
  },
  roleDesc: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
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
  inputFocused: {
    borderColor: COLORS.borderFocus,
  },
  inputMismatch: {
    borderColor: '#7a2929',
  },
  inputError: {
    borderColor: COLORS.danger,
  },
  fieldError: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  // Small grey/red hint text shown beneath a field. Re-used for both the
  // username rules and the password mismatch message.
  helpText: {
    color: '#fca5a5',
    fontSize: 12,
    marginTop: 6,
  },

  errorBanner: {
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#5c2020',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    lineHeight: 20,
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

  legalText: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 8,
  },

  footer: {
    marginTop: 28,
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
});
