/**
 * app/order/[id].tsx — Buyer order detail
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { confirmAction, showMessage } from '@/lib/alert';
import { api, ApiError, getProductImage, type Order, type OrderItem } from '@/lib/api';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#1a1a1a',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  danger: '#ef4444',
};

function formatPrice(n: number): string {
  return `₺${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function orderTotal(order: Order): number {
  if (order.total != null && !Number.isNaN(Number(order.total))) return Number(order.total);
  const tp = (order as Record<string, unknown>).total_price;
  if (tp != null && !Number.isNaN(Number(tp))) return Number(tp);
  return 0;
}

function canCancel(status: string): boolean {
  const s = status.toLowerCase();
  return s === 'pending' || s === 'processing' || s === 'confirmed';
}

export default function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getOrderById(id);
      setOrder(data);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load order');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = useCallback(() => {
    if (!order) return;
    confirmAction(
      'Cancel order',
      'Cancel this order?',
      async () => {
        setCancelling(true);
        try {
          await api.cancelOrder(order.id);
          setOrder((prev) => (prev ? { ...prev, status: 'cancelled' } : prev));
          showMessage('Cancelled', 'Your order was cancelled.');
        } catch (e) {
          showMessage(
            'Could not cancel',
            e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Try again.',
          );
        } finally {
          setCancelling(false);
        }
      },
      { confirmLabel: 'Cancel order', destructive: true },
    );
  }, [order]);

  const status = String(order?.status ?? 'pending');
  const items = (order?.items ?? []) as OrderItem[];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: order ? `Order #${order.id}` : 'Order',
          headerStyle: { backgroundColor: '#0a0a0a' },
          headerTintColor: '#ffffff',
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void load()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : order ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.statusCard}>
            <Text style={styles.statusLabel}>Status</Text>
            <Text style={styles.statusValue}>{status}</Text>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(orderTotal(order))}</Text>
          </View>

          <Text style={styles.sectionTitle}>Items</Text>
          {items.length === 0 ? (
            <Text style={styles.muted}>No line items returned for this order.</Text>
          ) : (
            items.map((line) => {
              const product = line.product;
              const uri = product ? getProductImage(product) : null;
              const name =
                product?.name ??
                (typeof (line as Record<string, unknown>).product_name === 'string'
                  ? ((line as Record<string, unknown>).product_name as string)
                  : `Product #${line.product_id}`);
              const unit = line.price ?? product?.price ?? 0;
              return (
                <Pressable
                  key={String(line.id)}
                  onPress={() => product?.id && router.push(`/product/${product.id}` as never)}
                  style={({ pressed }) => [styles.lineRow, pressed && { opacity: 0.85 }]}
                >
                  {uri ? (
                    <Image source={{ uri }} style={styles.lineImg} />
                  ) : (
                    <View style={[styles.lineImg, styles.lineImgPh]}>
                      <Ionicons name="image-outline" size={20} color={COLORS.textMuted} />
                    </View>
                  )}
                  <View style={styles.lineBody}>
                    <Text style={styles.lineName} numberOfLines={2}>
                      {name}
                    </Text>
                    <Text style={styles.lineMeta}>
                      Qty {line.quantity} · {formatPrice(Number(unit))}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                </Pressable>
              );
            })
          )}

          {canCancel(status) ? (
            <Pressable
              onPress={handleCancel}
              disabled={cancelling}
              style={({ pressed }) => [styles.cancelBtn, (pressed || cancelling) && { opacity: 0.7 }]}
            >
              {cancelling ? (
                <ActivityIndicator color={COLORS.danger} />
              ) : (
                <Text style={styles.cancelBtnText}>Cancel order</Text>
              )}
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: COLORS.textMuted, textAlign: 'center', marginBottom: 12 },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  retryText: { color: '#fff', fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 40 },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 20,
    gap: 4,
  },
  statusLabel: { color: COLORS.textMuted, fontSize: 12 },
  statusValue: { color: COLORS.text, fontSize: 20, fontWeight: '800', textTransform: 'capitalize' },
  totalLabel: { color: COLORS.textMuted, fontSize: 12, marginTop: 8 },
  totalValue: { color: COLORS.primary, fontSize: 22, fontWeight: '900' },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginBottom: 12 },
  muted: { color: COLORS.textMuted, marginBottom: 16 },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginBottom: 10,
  },
  lineImg: { width: 56, height: 56, borderRadius: 10 },
  lineImgPh: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2a2a2a' },
  lineBody: { flex: 1 },
  lineName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  lineMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  cancelBtn: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelBtnText: { color: COLORS.danger, fontWeight: '800', fontSize: 15 },
});
