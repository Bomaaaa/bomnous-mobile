/**
 * app/seller/onboarding.tsx — Seller shop setup (mirrors bomnousshop.vercel.app/onboarding.html)
 * Welcome → Basics → Contact → Categories → Success → Dashboard
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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

import { api, ApiError } from '@/lib/api';
import { isAuthApiError, isSellerUser, signOutAndRedirectToLogin, useAuth } from '@/lib/auth';
import { NC_CITIES, SHOP_CATEGORY_OPTIONS } from '@/lib/marketplace';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
};

const STEPS = ['Welcome', 'Basics', 'Contact', 'Categories', 'Success'] as const;

export default function SellerOnboardingScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [step, setStep] = useState(0);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [shopName, setShopName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<string>(NC_CITIES[0]);
  const [whatsapp, setWhatsapp] = useState('');
  const [phone, setPhone] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [shopFeedback, setShopFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [step]);

  const checkExistingShop = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const shop = await api.getMyShop();
      if (shop?.id) {
        router.replace('/seller/dashboard' as never);
        return;
      }
    } catch (e) {
      if (isAuthApiError(e)) {
        await signOutAndRedirectToLogin((href) => router.replace(href as never));
        return;
      }
    } finally {
      setChecking(false);
    }
  }, [auth.status, router]);

  useEffect(() => {
    void checkExistingShop();
  }, [checkExistingShop]);

  function toggleCategory(label: string) {
    setCategories((prev) =>
      prev.includes(label) ? prev.filter((c) => c !== label) : [...prev, label],
    );
  }

  function formatApiError(e: unknown): string {
    if (e instanceof ApiError) {
      if (e.status === 401) return 'Please sign in again, then retry creating your shop.';
      if (e.status === 409) return 'You already have a shop on this account.';
      const body = e.body;
      if (body && typeof body === 'object' && 'detail' in body) {
        const detail = (body as { detail: unknown }).detail;
        if (typeof detail === 'string') return detail;
        if (Array.isArray(detail)) {
          return detail
            .map((d) => (d && typeof d === 'object' && 'msg' in d ? String((d as { msg: unknown }).msg) : ''))
            .filter(Boolean)
            .join(' ') || e.message;
        }
      }
      return e.message || 'Could not create your shop. Try again.';
    }
    return e instanceof Error ? e.message : 'Could not create your shop. Try again.';
  }

  function validateCurrentStep(): boolean {
    setShopFeedback(null);
    if (step === 1) {
      if (!shopName.trim()) {
        setShopFeedback({ type: 'error', message: 'Please enter your shop name.' });
        return false;
      }
      if (!location) {
        setShopFeedback({ type: 'error', message: 'Please choose your city.' });
        return false;
      }
    }
    if (step === 2) {
      if (!whatsapp.trim() && !phone.trim()) {
        setShopFeedback({
          type: 'error',
          message: 'Add at least a WhatsApp or phone number.',
        });
        return false;
      }
    }
    if (step === 3) {
      if (categories.length === 0) {
        setShopFeedback({ type: 'error', message: 'Pick at least one category.' });
        return false;
      }
    }
    return true;
  }

  function goToNextStep() {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  async function createShop() {
    if (!validateCurrentStep()) return;

    setSubmitting(true);
    setShopFeedback({ type: 'success', message: 'Creating your shop…' });

    try {
      const shop = await api.createShop({
        name: shopName.trim(),
        location,
        description: description.trim() || null,
        whatsapp: whatsapp.trim() || null,
        phone: phone.trim() || null,
        categories,
      });

      setShopFeedback({
        type: 'success',
        message: shop?.name
          ? `“${shop.name}” was created successfully!`
          : 'Shop created successfully!',
      });
      setStep(4);
    } catch (e) {
      if (isAuthApiError(e)) {
        setSubmitting(false);
        await signOutAndRedirectToLogin((href) => router.replace(href as never));
        return;
      }
      if (e instanceof ApiError && (e.status === 409 || e.status === 400)) {
        try {
          const existing = await api.getMyShop();
          if (existing?.id) {
            setShopFeedback({
              type: 'success',
              message: 'Your shop is already set up — continuing.',
            });
            setStep(4);
            return;
          }
        } catch (inner) {
          if (isAuthApiError(inner)) {
            setSubmitting(false);
            await signOutAndRedirectToLogin((href) => router.replace(href as never));
            return;
          }
        }
      }
      const msg = formatApiError(e);
      setShopFeedback({ type: 'error', message: msg });
      Alert.alert('Could not create shop', msg);
    } finally {
      setSubmitting(false);
    }
  }

  function handleFooterPress() {
    if (submitting) return;
    if (step === 3) {
      void createShop();
      return;
    }
    if (step === 4) {
      router.replace('/seller/dashboard' as never);
      return;
    }
    if (step === 0) {
      setStep(1);
      return;
    }
    goToNextStep();
  }

  if (auth.status === 'loading' || checking) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (auth.status === 'unauthenticated') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Text style={styles.muted}>Sign in to set up your shop.</Text>
          <Pressable
            onPress={() => router.push('/auth/login' as never)}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
          >
            <Text style={styles.primaryBtnText}>Sign in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!isSellerUser(auth.user)) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Text style={styles.title}>Seller accounts only</Text>
          <Text style={styles.muted}>Create a seller account to open a shop on Bomnous.</Text>
          <Pressable onPress={() => router.replace('/auth/register?role=seller' as never)}>
            <Text style={styles.link}>Register as seller</Text>
          </Pressable>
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
        <View style={styles.topBar}>
          <Text style={styles.brand}>BOMNOUS</Text>
          <Text style={styles.topTitle}>Seller setup</Text>
        </View>

        <StepIndicator current={step} />

        {shopFeedback ? (
          <View
            style={[
              styles.feedbackBanner,
              shopFeedback.type === 'error' ? styles.feedbackError : styles.feedbackSuccess,
            ]}
          >
            <Ionicons
              name={shopFeedback.type === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'}
              size={18}
              color={shopFeedback.type === 'error' ? '#fca5a5' : '#86efac'}
            />
            <Text
              style={[
                styles.feedbackText,
                shopFeedback.type === 'error' ? styles.feedbackTextError : styles.feedbackTextSuccess,
              ]}
            >
              {shopFeedback.message}
            </Text>
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 0 && (
            <View style={styles.panel}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>New seller</Text>
              </View>
              <Text style={styles.heroTitle}>Welcome, Seller.</Text>
              <Text style={styles.heroBody}>
                You're one step away from being discoverable on Bomnous. Let's set up your shop so
                customers across North Cyprus can find, trust, and buy from you.
              </Text>
            </View>
          )}

          {step === 1 && (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Shop basics</Text>
              <Text style={styles.sectionHint}>A great shop page starts with a clear story.</Text>
              <Field label="Shop name" value={shopName} onChangeText={setShopName} placeholder="e.g. Lefkoşa Atelier" />
              <Field
                label="Description"
                value={description}
                onChangeText={setDescription}
                placeholder="Warm, short, and specific works best."
                multiline
              />
              <Text style={styles.label}>Location</Text>
              <View style={styles.chipWrap}>
                {NC_CITIES.map((city) => (
                  <Chip
                    key={city}
                    label={city}
                    active={location === city}
                    onPress={() => setLocation(city)}
                  />
                ))}
              </View>
            </View>
          )}

          {step === 2 && (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Contact details</Text>
              <Text style={styles.sectionHint}>WhatsApp is best for quick shopper messages.</Text>
              <Field
                label="WhatsApp number"
                value={whatsapp}
                onChangeText={setWhatsapp}
                placeholder="+90 …"
                keyboardType="phone-pad"
              />
              <Field
                label="Phone number"
                value={phone}
                onChangeText={setPhone}
                placeholder="+90 …"
                keyboardType="phone-pad"
              />
            </View>
          )}

          {step === 3 && (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Shop category</Text>
              <Text style={styles.sectionHint}>Choose all that apply — this helps discovery.</Text>
              <View style={styles.chipWrap}>
                {SHOP_CATEGORY_OPTIONS.map((cat) => (
                  <Chip
                    key={cat}
                    label={cat}
                    active={categories.includes(cat)}
                    onPress={() => toggleCategory(cat)}
                  />
                ))}
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={styles.panel}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark" size={40} color="#fff" />
              </View>
              <Text style={styles.heroTitle}>Your shop is live!</Text>
              <Text style={styles.heroBody}>
                We're excited to have you. Add your first products from the dashboard and get
                discovered by shoppers across North Cyprus.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, (step === 0 || step === 4) && styles.footerCentered]}>
          {step > 0 && step < 4 ? (
            <>
              <Pressable
                onPress={() => {
                  setShopFeedback(null);
                  setStep((s) => s - 1);
                }}
                style={styles.backBtn}
                disabled={submitting}
              >
                <Text style={styles.backBtnText}>Back</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleFooterPress()}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  styles.primaryBtnFlex,
                  pressed && { opacity: 0.9 },
                  submitting && { opacity: 0.6 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {step === 3 ? 'Create my shop' : 'Continue'}
                  </Text>
                )}
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => void handleFooterPress()}
              disabled={submitting}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.primaryBtnFull,
                pressed && { opacity: 0.9 },
                submitting && { opacity: 0.6 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {step === 4 ? 'Go to my dashboard' : "Let's set up your shop"}
                </Text>
              )}
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepIndicator({ current }: { current: number }) {
  return (
    <View style={styles.stepsRow}>
      {STEPS.map((label, i) => (
        <View key={label} style={styles.stepItem}>
          <View style={[styles.stepDot, i <= current && styles.stepDotActive]}>
            <Text style={[styles.stepNum, i <= current && styles.stepNumActive]}>{i + 1}</Text>
          </View>
          {i < STEPS.length - 1 ? (
            <View style={[styles.stepLine, i < current && styles.stepLineActive]} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'phone-pad';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#666"
        style={[styles.input, multiline && styles.inputMulti]}
        multiline={multiline}
        keyboardType={keyboardType}
      />
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  topBar: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  brand: { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 4 },
  topTitle: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginTop: 4 },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#142a14',
    borderColor: '#225522',
  },
  feedbackError: {
    backgroundColor: '#2a1212',
    borderColor: '#5c2020',
  },
  feedbackText: { flex: 1, fontSize: 13, lineHeight: 18 },
  feedbackTextSuccess: { color: '#86efac' },
  feedbackTextError: { color: '#fca5a5' },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center' },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  stepDotActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  stepNum: { color: COLORS.textMuted, fontSize: 12, fontWeight: '800' },
  stepNumActive: { color: '#fff' },
  stepLine: { width: 18, height: 2, backgroundColor: COLORS.border, marginHorizontal: 2 },
  stepLineActive: { backgroundColor: COLORS.primary },
  scroll: { paddingHorizontal: 20, paddingBottom: 24 },
  panel: { gap: 14 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1a1030',
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  heroTitle: { color: COLORS.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  heroBody: { color: COLORS.textMuted, fontSize: 15, lineHeight: 22 },
  sectionTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  sectionHint: { color: COLORS.textMuted, fontSize: 14, marginBottom: 4 },
  field: { marginBottom: 8 },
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
  inputMulti: { minHeight: 100, textAlignVertical: 'top' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: '#1a1030' },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: COLORS.text },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerCentered: {
    justifyContent: 'center',
  },
  backBtn: { paddingVertical: 14, paddingHorizontal: 16 },
  backBtnText: { color: COLORS.textMuted, fontWeight: '700', fontSize: 15 },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnFlex: {
    flex: 1,
  },
  primaryBtnFull: {
    alignSelf: 'stretch',
    width: '100%',
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  muted: { color: COLORS.textMuted, textAlign: 'center', lineHeight: 22 },
  link: { color: COLORS.primary, fontWeight: '800', marginTop: 8 },
});
