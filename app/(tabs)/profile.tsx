/**
 * app/(tabs)/profile.tsx — Profile hub
 * Checks AsyncStorage for JWT, loads GET /api/users/me when signed in,
 * and links to wishlist, seller tools, and sign-out.
 */

import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  api,
  ApiError,
  setAuthToken,
  TOKEN_STORAGE_KEY,
  type Order,
  type User,
} from '@/lib/api';
import { isSellerUser, logout, refreshAuthUserFromServer, useAuth } from '@/lib/auth';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useI18n } from '@/context/I18nContext';
import { confirmAction, showMessage } from '@/lib/alert';
import { pickAndUploadImage } from '@/lib/imageUpload';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  danger: '#ef4444',
};

function initialsFromUser(u: User | null): string {
  const raw = u?.username?.trim() || u?.email?.trim() || '?';
  const parts = raw.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

function formatOrderDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function orderTotal(order: Order): number {
  if (order.total != null && !Number.isNaN(Number(order.total))) return Number(order.total);
  const tp = (order as Record<string, unknown>).total_price;
  if (tp != null && !Number.isNaN(Number(tp))) return Number(tp);
  return 0;
}

function statusBadgeStyle(status: string) {
  const s = status.toLowerCase();
  if (s === 'pending') return { bg: '#F59E0B', fg: '#0a0a0a' };
  if (s === 'processing' || s === 'confirmed') return { bg: '#3B82F6', fg: '#ffffff' };
  if (s === 'shipped') return { bg: '#7C3AED', fg: '#ffffff' };
  if (s === 'delivered') return { bg: '#10B981', fg: '#ffffff' };
  if (s === 'cancelled') return { bg: '#EF4444', fg: '#ffffff' };
  return { bg: '#1a1a1a', fg: '#9a9a9a' };
}

export default function ProfileScreen() {
  const router = useRouter();
  const { refreshOrders } = useLocalSearchParams<{ refreshOrders?: string }>();
  const auth = useAuth();
  const { t } = useI18n();
  const [profile, setProfile] = useState<User | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [hasShop, setHasShop] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [upgradingSeller, setUpgradingSeller] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | number | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const loadProfile = useCallback(async () => {
    const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setProfile(null);
      setProfileError(null);
      return;
    }
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const u = await api.getCurrentUser();
      setProfile(u);
      if (isSellerUser(u)) {
        const shop = await api.getMyShop();
        setHasShop(Boolean(shop?.id));
      } else {
        setHasShop(null);
      }
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load profile';
      setProfileError(msg);
      setProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const list = await api.getOrders();
      setOrders(list);
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load orders';
      setOrdersError(msg);
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }, [auth.status]);

  useFocusEffect(
    useCallback(() => {
      if (auth.status === 'authenticated') {
        loadProfile();
        loadOrders();
      }
    }, [auth.status, loadProfile, loadOrders, refreshOrders]),
  );

  const handleBecomeSeller = useCallback(async () => {
    setUpgradingSeller(true);
    try {
      await api.upgradeToSeller();
      await refreshAuthUserFromServer();
      await loadProfile();
      Alert.alert("You're now a seller! 🎉", 'Set up your shop from Seller tools when you are ready.');
    } catch {
      Alert.alert('Something went wrong', 'Please try again.');
    } finally {
      setUpgradingSeller(false);
    }
  }, [loadProfile]);

  const handleUploadAvatar = useCallback(async () => {
    setUploadingAvatar(true);
    try {
      const url = await pickAndUploadImage('avatars');
      if (!url) return;
      const updated = await api.updateMyProfile({ profile_picture: url });
      setProfile((prev) => prev ? { ...prev, ...updated, profile_picture: url } : prev);
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Could not upload photo.');
    } finally {
      setUploadingAvatar(false);
    }
  }, []);

  const handleCancelOrder = useCallback(
    (orderId: string | number) => {
      confirmAction(
        'Cancel Order',
        'Are you sure you want to cancel this order?',
        async () => {
          setCancellingOrderId(orderId);
          // Optimistic update — flip status immediately so the UI responds at once
          setOrders((prev) =>
            prev.map((o) =>
              String(o.id) === String(orderId) ? { ...o, status: 'cancelled' } : o,
            ),
          );
          try {
            await api.cancelOrder(orderId);
            // Refresh from server to confirm server state
            void loadOrders();
            showMessage('Order cancelled', 'Your order has been cancelled.');
          } catch (e) {
            // Roll back optimistic update on failure
            void loadOrders();
            showMessage(
              'Could not cancel',
              e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Please try again.',
            );
          } finally {
            setCancellingOrderId(null);
          }
        },
        { confirmLabel: 'Cancel Order', destructive: true },
      );
    },
    [loadOrders],
  );

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      setProfile(null);
      router.replace('/auth/login' as never);
    } finally {
      setSigningOut(false);
    }
  }

  if (auth.status === 'loading') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (auth.status === 'unauthenticated') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.signedOutScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBlock}>
            <Text style={styles.brandWordmark}>BOMNOUS</Text>
            <View style={styles.brandUnderline} />
          </View>
          <Text style={styles.signedOutTitle}>Sign in to your account</Text>
          <Text style={styles.signedOutSubtitle}>
            Save favourites, message sellers, and manage orders from one place.
          </Text>
          <Pressable
            onPress={() => router.push('/auth/login' as never)}
            style={({ pressed }) => [styles.purpleBtn, pressed && { opacity: 0.9 }]}
          >
            <Text style={styles.purpleBtnText}>Sign In</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const displayUser = profile ?? auth.user;
  const username = displayUser?.username?.trim() || '—';
  const email = displayUser?.email?.trim() || '—';
  const fullName = displayUser?.full_name?.trim();
  const roleLabel = isSellerUser(displayUser) ? 'Seller' : 'Buyer';
  const initials = initialsFromUser(displayUser);
  const isSeller = isSellerUser(displayUser);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={styles.pageTitle}>Profile</Text>
          {loadingProfile ? <ActivityIndicator color={COLORS.primary} size="small" /> : null}
        </View>

        {profileError ? (
          <View style={styles.errBanner}>
            <Ionicons name="alert-circle-outline" size={18} color="#fca5a5" />
            <Text style={styles.errText}>{profileError}</Text>
            {/validate credentials|not authenticated|unauthorized|token|expired/i.test(profileError) ? (
              <Pressable
                onPress={async () => {
                  await setAuthToken(null);
                  router.replace('/auth/login' as never);
                }}
                hitSlop={8}
              >
                <Text style={styles.retryLink}>Sign in again</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => loadProfile()} hitSlop={8}>
                <Text style={styles.retryLink}>Retry</Text>
              </Pressable>
            )}
          </View>
        ) : null}

        <View style={styles.heroCard}>
          <Pressable onPress={() => void handleUploadAvatar()} disabled={uploadingAvatar} style={styles.avatarWrap}>
            {profile?.profile_picture ? (
              // eslint-disable-next-line @typescript-eslint/no-require-imports
              <Image source={{ uri: profile.profile_picture }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatar}>
                {uploadingAvatar ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.avatarText}>{initials}</Text>
                )}
              </View>
            )}
            <View style={styles.avatarCameraIcon}>
              <Ionicons name="camera-outline" size={12} color="#fff" />
            </View>
          </Pressable>
          <View style={styles.heroText}>
            {fullName ? <Text style={styles.fullName}>{fullName}</Text> : null}
            <Text style={styles.username}>@{username}</Text>
            <Text style={styles.email}>{email}</Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>{roleLabel}</Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push('/profile/edit' as never)}
            style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="create-outline" size={18} color={COLORS.primary} />
            <Text style={styles.editBtnText}>Edit</Text>
          </Pressable>
        </View>

        <Text style={styles.menuSection}>Orders</Text>
        <View style={styles.ordersBlock}>
          {loadingOrders ? (
            <ActivityIndicator color={COLORS.primary} style={styles.ordersLoader} />
          ) : ordersError ? (
            <View style={styles.ordersEmpty}>
              <Text style={styles.ordersEmptyText}>{ordersError}</Text>
              <Pressable onPress={() => loadOrders()} hitSlop={8}>
                <Text style={styles.retryLink}>Retry</Text>
              </Pressable>
            </View>
          ) : orders.length === 0 ? (
            <Text style={styles.ordersEmptyText}>No orders yet</Text>
          ) : (
            orders.map((order) => {
              const badge = statusBadgeStyle(String(order.status ?? 'pending'));
              const isPending = ['pending', 'processing', 'confirmed'].includes(
                String(order.status ?? '').toLowerCase(),
              );
              const isCancelling = cancellingOrderId === order.id;
              return (
                <View key={String(order.id)} style={styles.orderRow}>
                  <Pressable
                    onPress={() => router.push(`/order/${order.id}` as never)}
                    style={({ pressed }) => [styles.orderMainPress, pressed && { opacity: 0.88 }]}
                  >
                    <Text style={styles.orderId}>#ORD-{order.id}</Text>
                    <Text style={styles.orderDate}>{formatOrderDate(order.created_at)}</Text>
                    <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusPillText, { color: badge.fg }]}>
                        {String(order.status ?? 'pending')}
                      </Text>
                    </View>
                  </Pressable>
                  <View style={styles.orderRight}>
                    <Text style={styles.orderTotal}>
                      ₺{orderTotal(order).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </Text>
                    {isPending ? (
                      <Pressable
                        onPress={() => handleCancelOrder(order.id)}
                        disabled={isCancelling}
                        style={({ pressed }) => [
                          styles.cancelOrderBtn,
                          (pressed || isCancelling) && { opacity: 0.6 },
                        ]}
                      >
                        {isCancelling ? (
                          <ActivityIndicator size="small" color={COLORS.danger} />
                        ) : (
                          <Text style={styles.cancelOrderText}>Cancel</Text>
                        )}
                      </Pressable>
                    ) : (
                      <Pressable onPress={() => router.push(`/order/${order.id}` as never)} hitSlop={8}>
                        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </View>

        <Text style={styles.menuSection}>Menu</Text>

        <MenuRow
          icon="heart-outline"
          label="My Wishlist"
          onPress={() => router.push('/wishlist' as never)}
        />
        {!isSeller ? (
          <Pressable
            onPress={() => void handleBecomeSeller()}
            disabled={upgradingSeller}
            style={({ pressed }) => [
              styles.menuRow,
              styles.becomeSellerRow,
              (pressed || upgradingSeller) && { opacity: 0.75 },
            ]}
          >
            <Ionicons name="storefront-outline" size={22} color={COLORS.primary} />
            <Text style={[styles.menuLabel, styles.becomeSellerLabel]}>Become a Seller</Text>
            {upgradingSeller ? (
              <ActivityIndicator color={COLORS.primary} size="small" />
            ) : (
              <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
            )}
          </Pressable>
        ) : null}

        {isSeller ? (
          <>
            <Text style={styles.menuSection}>Seller tools</Text>
            {hasShop === false ? (
              <MenuRow
                icon="rocket-outline"
                label="Set up your shop"
                onPress={() => router.push('/seller/onboarding' as never)}
              />
            ) : null}
            <MenuRow
              icon="speedometer-outline"
              label="Seller Dashboard"
              onPress={() => router.push('/seller/dashboard' as never)}
            />
          </>
        ) : null}

        <Text style={styles.menuSection}>{t('language')}</Text>
        <View style={styles.languageCard}>
          <LanguageToggle />
        </View>

        <View style={styles.spacer} />

        <Pressable
          onPress={handleLogout}
          disabled={signingOut}
          style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.75 }]}
        >
          {signingOut ? (
            <ActivityIndicator color={COLORS.danger} />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function MenuRow({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.75 }]}
    >
      <Ionicons name={icon} size={22} color={COLORS.textMuted} />
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  signedOutScroll: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 48,
    paddingBottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBlock: { alignItems: 'center', marginBottom: 28 },
  brandWordmark: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 6,
  },
  brandUnderline: {
    marginTop: 10,
    width: 48,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  signedOutTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  signedOutSubtitle: {
    color: COLORS.textMuted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 12,
    maxWidth: 320,
  },
  purpleBtn: {
    marginTop: 32,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 999,
    minWidth: 220,
    alignItems: 'center',
  },
  purpleBtnText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  pageTitle: { color: COLORS.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2a1212',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#5c2020',
  },
  errText: { color: '#fca5a5', flex: 1, fontSize: 13 },
  retryLink: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
    marginBottom: 24,
  },
  avatarWrap: { position: 'relative' },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: { width: 64, height: 64, borderRadius: 32 },
  avatarCameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  heroText: { flex: 1 },
  fullName: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  username: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 2 },
  email: { color: COLORS.textMuted, fontSize: 14, marginTop: 4 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#1a1030',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  rolePillText: { color: COLORS.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  editBtn: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  editBtnText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  menuSection: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 4,
  },
  ordersBlock: {
    backgroundColor: '#1a1a1a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 20,
    gap: 12,
  },
  ordersLoader: { paddingVertical: 12 },
  ordersEmpty: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  ordersEmptyText: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center' },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  orderMain: { flex: 1, gap: 6 },
  orderMainPress: { flex: 1, gap: 6 },
  orderRight: { alignItems: 'flex-end', gap: 6 },
  orderId: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  orderDate: { color: COLORS.textMuted, fontSize: 13 },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  orderTotal: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  cancelOrderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.danger,
    minWidth: 52,
    alignItems: 'center',
  },
  cancelOrderText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  becomeSellerRow: { borderColor: '#3d2a66' },
  becomeSellerLabel: { color: COLORS.primary },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: 10,
    gap: 12,
  },
  menuLabel: { flex: 1, color: COLORS.text, fontSize: 16, fontWeight: '600' },
  languageCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: 10,
    alignItems: 'flex-start',
  },
  spacer: { height: 24 },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3a1a1a',
  },
  signOutText: { color: COLORS.danger, fontSize: 16, fontWeight: '800' },
});
