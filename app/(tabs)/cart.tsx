/**
 * app/(tabs)/cart.tsx — CART
 * Fetches GET /api/cart/, shows line totals + bag total, remove lines,
 * and Checkout via POST /api/cart/checkout (or /api/orders/ fallback).
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '@/context/CartContext';
import { api, ApiError, getProductImage, type CartItem, type Product } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  surfaceCard: '#ffffff',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  textOnLight: '#0a0a0a',
  textOnLightMuted: '#5b5b5b',
  primary: '#7C3AED',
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

function productTitle(item: CartItem): string {
  const p = item.product as Product | undefined;
  return p?.name ? String(p.name) : 'Product';
}

function productImage(item: CartItem): string | null {
  const p = item.product as Product | undefined;
  return p ? getProductImage(p) : null;
}

export default function CartScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { refreshCartCount, decrementCartCount, clearCartCount } = useCart();

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | number | null>(null);
  const [clearing, setClearing] = useState(false);

  const loadCart = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCart();
      setItems(data);
      // sync the global badge count
      void refreshCartCount();
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load cart';
      setError(msg);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [auth.status, refreshCartCount]);

  useFocusEffect(
    useCallback(() => {
      loadCart();
    }, [loadCart]),
  );

  const total = items.reduce((sum, row) => sum + lineTotal(row), 0);

  const onRemove = useCallback(
    async (item: CartItem) => {
      const snapshot = [...items];
      setItems((rows) => rows.filter((r) => r.id !== item.id));
      decrementCartCount();
      setRemovingId(item.id);
      try {
        await api.removeCartItem(item.id);
      } catch (e) {
        setItems(snapshot);
        void refreshCartCount();
        Alert.alert(
          'Cart',
          e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not remove',
        );
      } finally {
        setRemovingId(null);
      }
    },
    [items, decrementCartCount, refreshCartCount],
  );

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

  const onCheckout = useCallback(() => {
    if (items.length === 0) return;
    router.push('/checkout' as never);
  }, [items.length, router]);

  if (auth.status === 'loading') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (auth.status !== 'authenticated') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Your bag</Text>
        </View>
        <View style={styles.stateBox}>
          <Ionicons name="bag-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.stateTitle}>Sign in to see your bag</Text>
          <Text style={styles.stateMsg}>
            Save pieces and checkout faster when you have an account.
          </Text>
          <Pressable
            onPress={() => router.push('/auth/login')}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.primaryBtnText}>Sign in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Your bag</Text>
        <Text style={styles.subtitle}>
          {items.length === 0 && !loading
            ? 'Nothing here yet'
            : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} size="large" />
          <Text style={styles.loadingText}>Loading your bag…</Text>
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.stateTitle}>Could not load cart</Text>
          <Text style={styles.stateMsg}>{error}</Text>
          <Pressable
            onPress={() => loadCart()}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.primaryBtnText}>Try again</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.stateBox}>
          <Ionicons name="bag-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.stateTitle}>Your cart is empty</Text>
          <Text style={styles.stateMsg}>
            Browse the shop and tap Add to Cart on anything you love.
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)' as never)}
            style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.primaryBtnText}>Start Shopping</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(row) => String(row.id)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <CartLine
                item={item}
                busy={removingId === item.id}
                onRemove={() => void onRemove(item)}
                onPress={() => {
                  const pid = (item.product as Product | undefined)?.id ?? item.product_id;
                  if (pid != null) router.push(`/product/${pid}` as never);
                }}
              />
            )}
          />
          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{formatPrice(total)}</Text>
            </View>
            <View style={styles.footerActions}>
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
              <Pressable
                onPress={onCheckout}
                style={({ pressed }) => [
                  styles.checkoutBtn,
                  pressed && { opacity: 0.88 },
                ]}
              >
                <Text style={styles.checkoutBtnText}>Checkout →</Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

function CartLine({
  item,
  onRemove,
  onPress,
  busy,
}: {
  item: CartItem;
  onRemove: () => void;
  onPress: () => void;
  busy: boolean;
}) {
  const uri = productImage(item);
  const qty = Number(item.quantity) || 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.line, pressed && { opacity: 0.92 }]}
    >
      <View style={styles.thumbWrap}>
        {uri ? (
          <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder]}>
            <Ionicons name="image-outline" size={22} color={COLORS.textOnLightMuted} />
          </View>
        )}
      </View>
      <View style={styles.lineBody}>
        <Text style={styles.lineName} numberOfLines={2}>
          {productTitle(item)}
        </Text>
        <Text style={styles.lineMeta}>
          {formatPrice((item.product as Product | undefined)?.price)} · Qty {qty}
        </Text>
        <Text style={styles.lineSubtotal}>{formatPrice(lineTotal(item))}</Text>
      </View>
      <Pressable
        onPress={onRemove}
        disabled={busy}
        hitSlop={8}
        style={({ pressed }) => [styles.removeBtn, (pressed || busy) && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel="Remove from cart"
      >
        {busy ? (
          <ActivityIndicator size="small" color={COLORS.danger} />
        ) : (
          <Ionicons name="trash-outline" size={22} color={COLORS.danger} />
        )}
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },
  stateBox: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  stateTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  stateMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    marginTop: 8,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 999,
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  // List
  listContent: { paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 20,
    padding: 14,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  thumbWrap: { borderRadius: 12, overflow: 'hidden', width: 60, height: 60, backgroundColor: '#f4f4f5' },
  thumb: { width: '100%', height: '100%' },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  lineBody: { flex: 1, gap: 4 },
  lineName: { fontSize: 15, fontWeight: '600', color: COLORS.textOnLight, lineHeight: 20 },
  lineMeta: { fontSize: 13, color: COLORS.textOnLightMuted },
  lineSubtotal: { fontSize: 16, fontWeight: '800', color: COLORS.textOnLight, marginTop: 2 },
  removeBtn: { padding: 8, alignSelf: 'flex-start' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: COLORS.bg,
    gap: 14,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  totalValue: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  footerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clearBagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.danger,
    minHeight: 54,
    justifyContent: 'center',
  },
  clearBagText: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },
  checkoutBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  checkoutBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
});
