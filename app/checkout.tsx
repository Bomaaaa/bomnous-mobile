/**
 * app/checkout.tsx — Order review, demo payment, confirmation
 * Payment demo: type "2026" in the payment code field to unlock Confirm Purchase.
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '@/context/CartContext';
import {
  api,
  ApiError,
  getProductImage,
  setAuthToken,
  type CartItem,
  type Product,
} from '@/lib/api';

const DEMO_CODE = '2026';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#1a1a1a',
  surfaceCard: '#ffffff',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  textOnLight: '#0a0a0a',
  textOnLightMuted: '#5b5b5b',
  primary: '#7C3AED',
  success: '#10B981',
  danger: '#ef4444',
};

function formatPrice(price: number | undefined | null): string {
  if (price === undefined || price === null || Number.isNaN(Number(price))) return '—';
  return `₺${Number(price).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function lineTotal(item: CartItem): number {
  const p = item.product as Product | undefined;
  const unit = p?.price != null ? Number(p.price) : 0;
  return unit * (Number(item.quantity) || 0);
}

function isAuthError(msg: string | null): boolean {
  if (!msg) return false;
  const m = msg.toLowerCase();
  return m.includes('validate credentials') || m.includes('not authenticated') || m.includes('unauthorized') || m.includes('token') || m.includes('expired');
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { clearCartCount } = useCart();

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [paymentCode, setPaymentCode] = useState('');

  const codeUnlocked = paymentCode === DEMO_CODE;

  const loadCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCart();
      setItems(data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load cart');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const subtotal = items.reduce((sum, row) => sum + lineTotal(row), 0);
  const total = subtotal; // free shipping

  const onClearBag = useCallback(async () => {
    if (items.length === 0) return;
    Alert.alert('Clear Bag', 'Remove all items from your bag?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear all',
        style: 'destructive',
        onPress: async () => {
          setClearing(true);
          try {
            await api.clearCart(items.map((i) => ({ id: i.id })));
            clearCartCount();
            setItems([]);
          } catch {
            Alert.alert('Error', 'Could not clear bag. Try removing items manually.');
          } finally {
            setClearing(false);
          }
        },
      },
    ]);
  }, [items, clearCartCount]);

  const onConfirm = useCallback(async () => {
    if (items.length === 0 || !codeUnlocked) return;
    setConfirming(true);
    try {
      await api.createOrder();
      clearCartCount();
      setOrderPlaced(true);
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Could not place your order. Please try again.';
      Alert.alert('Order failed', msg);
    } finally {
      setConfirming(false);
    }
  }, [items.length, codeUnlocked, clearCartCount]);

  if (orderPlaced) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.successWrap}>
          <View style={styles.successIconWrap}>
            <Ionicons name="checkmark-circle" size={88} color={COLORS.success} />
          </View>
          <Text style={styles.successTitle}>Order placed!</Text>
          <Text style={styles.successMsg}>
            Your order is confirmed and being processed. Track it in Profile → Orders.
          </Text>
          <Pressable
            onPress={() =>
              router.replace({
                pathname: '/(tabs)/profile',
                params: { refreshOrders: String(Date.now()) },
              } as never)
            }
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.primaryBtnText}>View Orders</Text>
          </Pressable>
          <Pressable
            onPress={() => router.replace('/(tabs)' as never)}
            style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.secondaryBtnText}>Keep Shopping</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: 'Checkout', headerShown: true }} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading your order…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.errorTitle}>Couldn't load cart</Text>
          <Text style={styles.errorMsg}>{error}</Text>
          {isAuthError(error) ? (
            <Pressable
              onPress={async () => {
                await setAuthToken(null);
                router.replace('/auth/login' as never);
              }}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.primaryBtnText}>Sign in again</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void loadCart()}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.primaryBtnText}>Try again</Text>
            </Pressable>
          )}
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="bag-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.errorTitle}>Your cart is empty</Text>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.primaryBtnText}>Go Back</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(row) => String(row.id)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.listHeader}>
                <Text style={styles.sectionTitle}>Order Summary</Text>
                <Pressable
                  onPress={() => void onClearBag()}
                  disabled={clearing}
                  style={({ pressed }) => [styles.clearBagBtn, pressed && { opacity: 0.7 }]}
                >
                  {clearing ? (
                    <ActivityIndicator size="small" color={COLORS.danger} />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                      <Text style={styles.clearBagText}>Clear Bag</Text>
                    </>
                  )}
                </Pressable>
              </View>
            }
            renderItem={({ item }) => {
              const p = item.product as Product | undefined;
              const uri = p ? getProductImage(p) : null;
              const qty = Number(item.quantity) || 0;
              return (
                <View style={styles.line}>
                  <View style={styles.thumbWrap}>
                    {uri ? (
                      <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
                    ) : (
                      <View style={[styles.thumb, styles.thumbPh]}>
                        <Ionicons name="image-outline" size={20} color={COLORS.textOnLightMuted} />
                      </View>
                    )}
                  </View>
                  <View style={styles.lineBody}>
                    <Text style={styles.lineName} numberOfLines={2}>
                      {p?.name ?? 'Product'}
                    </Text>
                    <Text style={styles.lineMeta}>
                      {formatPrice(p?.price)} · Qty {qty}
                    </Text>
                  </View>
                  <Text style={styles.lineTotal}>{formatPrice(lineTotal(item))}</Text>
                </View>
              );
            }}
            ListFooterComponent={
              <View>
                <View style={styles.summaryBox}>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Subtotal</Text>
                    <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Shipping</Text>
                    <Text style={[styles.summaryValue, { color: COLORS.success }]}>Free</Text>
                  </View>
                  <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalValue}>{formatPrice(total)}</Text>
                  </View>
                </View>

                {/* Payment Code */}
                <View style={styles.paymentBox}>
                  <View style={styles.paymentHeader}>
                    <Ionicons name="card-outline" size={18} color={codeUnlocked ? COLORS.success : COLORS.textMuted} />
                    <Text style={styles.paymentTitle}>Payment Code</Text>
                    {codeUnlocked ? (
                      <View style={styles.unlockedBadge}>
                        <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                        <Text style={styles.unlockedText}>Unlocked</Text>
                      </View>
                    ) : null}
                  </View>
                  <TextInput
                    style={[
                      styles.codeInput,
                      codeUnlocked && styles.codeInputUnlocked,
                    ]}
                    placeholder="Enter payment code"
                    placeholderTextColor="#555"
                    value={paymentCode}
                    onChangeText={setPaymentCode}
                    keyboardType="number-pad"
                    maxLength={8}
                    secureTextEntry
                  />
                  {!codeUnlocked && paymentCode.length > 0 ? (
                    <Text style={styles.codeHint}>Incorrect code — try again</Text>
                  ) : null}
                  {!paymentCode ? (
                    <Text style={styles.codeHint}>Enter your payment code to confirm</Text>
                  ) : null}
                </View>
              </View>
            }
          />

          <View style={styles.footer}>
            <View style={styles.addressHint}>
              <Ionicons name="location-outline" size={16} color={COLORS.textMuted} />
              <Text style={styles.addressHintText}>Delivering across North Cyprus</Text>
            </View>
            <Pressable
              onPress={() => void onConfirm()}
              disabled={confirming || !codeUnlocked}
              style={({ pressed }) => [
                styles.confirmBtn,
                !codeUnlocked && styles.confirmBtnDisabled,
                (pressed || confirming) && { opacity: 0.88 },
              ]}
            >
              {confirming ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="bag-check-outline" size={20} color="#fff" />
                  <Text style={styles.confirmBtnText}>
                    {codeUnlocked ? `Confirm Purchase · ${formatPrice(total)}` : 'Enter payment code above'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },
  errorTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  errorMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  listContent: { padding: 20, gap: 12 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  clearBagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  clearBagText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 18,
    padding: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  thumbWrap: { width: 56, height: 56, borderRadius: 12, overflow: 'hidden', backgroundColor: '#f4f4f5' },
  thumb: { width: '100%', height: '100%' },
  thumbPh: { alignItems: 'center', justifyContent: 'center' },
  lineBody: { flex: 1, gap: 4 },
  lineName: { fontSize: 14, fontWeight: '600', color: COLORS.textOnLight, lineHeight: 18 },
  lineMeta: { fontSize: 12, color: COLORS.textOnLightMuted },
  lineTotal: { fontSize: 15, fontWeight: '800', color: COLORS.textOnLight },
  summaryBox: {
    marginTop: 4,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { color: COLORS.textMuted, fontSize: 14, fontWeight: '500' },
  summaryValue: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  summaryTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    marginTop: 4,
  },
  totalLabel: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  totalValue: { color: COLORS.primary, fontSize: 20, fontWeight: '900' },
  // Payment code
  paymentBox: {
    marginTop: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 10,
    marginBottom: 8,
  },
  paymentHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  paymentTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', flex: 1 },
  unlockedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unlockedText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
  codeInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 6,
    backgroundColor: '#0f0f0f',
  },
  codeInputUnlocked: {
    borderColor: COLORS.success,
    backgroundColor: '#0a1a0f',
  },
  codeHint: { color: COLORS.textMuted, fontSize: 12 },
  // Footer
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
    backgroundColor: COLORS.bg,
    gap: 12,
  },
  addressHint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addressHintText: { color: COLORS.textMuted, fontSize: 13 },
  confirmBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 54,
  },
  confirmBtnDisabled: { backgroundColor: '#2a1d49', opacity: 0.6 },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 999,
    marginTop: 8,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 13,
    borderRadius: 999,
    marginTop: 4,
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  successWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  successIconWrap: { marginBottom: 8 },
  successTitle: { color: COLORS.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  successMsg: {
    color: COLORS.textMuted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 300,
  },
});
