/**
 * app/seller/dashboard.tsx — Seller tools (role-gated)
 * Lists my products, inbox stats, create / edit / delete via REST + optional Supabase counts.
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, ApiError, getProductImage, type Product, type Shop, type User, type Order } from '@/lib/api';
import { parseTryPrice } from '@/lib/parsePrice';
import { isAuthApiError, isSellerUser, signOutAndRedirectToLogin, useAuth } from '@/lib/auth';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const SETUP_TIP_KEY = 'bomnous.seller.tip_dismissed';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  danger: '#ef4444',
};

function formatPrice(n: number) {
  return `₺${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export default function SellerDashboardScreen() {
  const router = useRouter();
  const auth = useAuth();
  const [me, setMe] = useState<User | null>(null);
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [shop, setShop] = useState<Shop | null>(null);
  const [shopId, setShopId] = useState<number | null>(null);
  const [msgCount, setMsgCount] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('women');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [saving, setSaving] = useState(false);
  const [tipDismissed, setTipDismissed] = useState(true);

  // Seller orders state
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  // Mark as Ready modal
  const [readyModalOrderId, setReadyModalOrderId] = useState<string | number | null>(null);
  const [pickupFrom, setPickupFrom] = useState('09:00');
  const [pickupTo, setPickupTo] = useState('18:00');
  const [notifying, setNotifying] = useState(false);

  const load = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setDenied(false);
    setLoadError(null);
    try {
      const u = await api.getCurrentUser();
      setMe(u);
      if (String(u.role ?? '').toLowerCase() !== 'seller') {
        setDenied(true);
        setProducts([]);
        setShopId(null);
        setMsgCount(null);
        return;
      }

      try {
        const shopData = await api.getMyShop();
        setShop(shopData);
        setShopId(typeof shopData?.id === 'number' ? shopData.id : Number(shopData?.id) || null);
      } catch {
        setShopId(null);
      }

      let list: Product[] = [];
      try {
        list = await api.getMyProducts();
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          setLoadError('Seller inventory endpoint is unavailable. Try again later.');
        } else {
          throw e;
        }
      }
      setProducts(list);

      const uid = u.id != null ? String(u.id) : '';
      if (isSupabaseConfigured && supabase && uid) {
        const { count, error } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .eq('receiver_id', uid);
        if (!error && typeof count === 'number') setMsgCount(count);
        else setMsgCount(null);
      } else {
        setMsgCount(null);
      }
    } catch (e) {
      if (isAuthApiError(e)) {
        await signOutAndRedirectToLogin((href) => router.replace(href as never));
        return;
      }
      const msg = e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load';
      setLoadError(msg);
      setDenied(false);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [auth.status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (auth.status !== 'authenticated') return;
    setLoadingOrders(true);
    api.getSellerOrders()
      .then(setSellerOrders)
      .catch(() => setSellerOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [auth.status]);

  useEffect(() => {
    void AsyncStorage.getItem(SETUP_TIP_KEY).then((v) => {
      setTipDismissed(v === 'true');
    });
  }, []);

  function dismissTip() {
    setTipDismissed(true);
    void AsyncStorage.setItem(SETUP_TIP_KEY, 'true');
  }

  function resetForm() {
    setName('');
    setPrice('');
    setCategory('women');
    setImageUrl('');
    setDescription('');
    setEditingId(null);
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setName(String(p.name ?? ''));
    setPrice(String(p.price ?? ''));
    setCategory(String(p.category ?? 'women'));
    setImageUrl(String(p.image_url ?? p.image ?? (Array.isArray(p.images) ? p.images[0] : '') ?? ''));
    setDescription(String(p.description ?? ''));
  }

  async function submitProduct() {
    if (!name.trim()) {
      Alert.alert('Missing name', 'Please enter a product name.');
      return;
    }
    const nPrice = parseTryPrice(price);
    if (nPrice == null) {
      Alert.alert('Invalid price', 'Enter a valid price (e.g. 3000 or 450). You can include ₺ or TL.');
      return;
    }

    if (shopId == null) {
      Alert.alert('No shop', 'Complete seller setup before adding products.');
      router.replace('/seller/onboarding' as never);
      return;
    }

    const body: Record<string, unknown> = {
      name: name.trim(),
      price: nPrice,
      stock: 1,
      shop_id: shopId,
      category: category.trim() || 'women',
      description: description.trim() || name.trim(),
      ...(imageUrl.trim() ? { image_url: imageUrl.trim() } : {}),
    };

    setSaving(true);
    try {
      if (editingId != null) {
        const updated = await api.updateProduct(editingId, body);
        setProducts((prev) => prev.map((x) => (String(x.id) === String(editingId) ? { ...x, ...updated } : x)));
        Alert.alert('Saved', 'Product updated.');
      } else {
        const created = await api.createProduct(body);
        setProducts((prev) => [created, ...prev]);
        Alert.alert('Published', 'Your product is live.');
      }
      resetForm();
      void load();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Request failed';
      Alert.alert('Could not save', msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleNotifyReady() {
    if (!readyModalOrderId) return;
    setNotifying(true);
    try {
      await api.notifyOrderReady(readyModalOrderId, pickupFrom, pickupTo);
      setReadyModalOrderId(null);
      Alert.alert('Buyer notified! ✅', `Pickup window: ${pickupFrom} – ${pickupTo}`);
      setSellerOrders((prev) =>
        prev.map((o) => String(o.id) === String(readyModalOrderId) ? { ...o, status: 'ready' } : o),
      );
    } catch {
      Alert.alert('Could not notify', 'Backend endpoint not available yet. Implement POST /api/orders/:id/notify-ready on the grad backend.');
    } finally {
      setNotifying(false);
    }
  }

  function confirmDelete(p: Product) {
    Alert.alert('Delete product', `Remove “${p.name}”? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteProduct(p.id);
            setProducts((prev) => prev.filter((x) => String(x.id) !== String(p.id)));
            if (editingId != null && String(editingId) === String(p.id)) resetForm();
          } catch (e) {
            const msg = e instanceof ApiError ? e.message : 'Delete failed';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
  }

  if (auth.status === 'loading' || loading) {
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
        <View style={styles.blocked}>
          <Text style={styles.blockedTitle}>Sign in as a seller</Text>
          <Text style={styles.blockedBody}>You need an account with the seller role to open this dashboard.</Text>
          <Pressable
            onPress={() => router.push('/auth/login' as never)}
            style={({ pressed }) => [styles.purpleBtn, pressed && { opacity: 0.9 }]}
          >
            <Text style={styles.purpleBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (denied) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.blocked}>
          <Ionicons name="lock-closed-outline" size={40} color={COLORS.textMuted} />
          <Text style={styles.blockedTitle}>Seller access only</Text>
          <Text style={styles.blockedBody}>
            Your account is signed in as a buyer. Become a seller on Bomnous Shops (web) to unlock this dashboard.
          </Text>
          <Pressable onPress={() => router.back()} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Go back</Text>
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
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.top}>
            <Text style={styles.title}>Seller dashboard</Text>
            <Text style={styles.welcome}>
              {shop?.name ? shop.name : `Hi, ${me?.username ?? 'seller'}`}
            </Text>
            {shop?.location ? (
              <Text style={styles.shopMeta}>{shop.location}</Text>
            ) : null}
          </View>

          {loadError ? (
            <View style={styles.warn}>
              <Ionicons name="information-circle-outline" size={18} color="#fde68a" />
              <Text style={styles.warnText}>{loadError}</Text>
            </View>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{products.length}</Text>
              <Text style={styles.statLabel}>Products listed</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{msgCount ?? '—'}</Text>
              <Text style={styles.statLabel}>Messages received</Text>
            </View>
          </View>

          {!tipDismissed && (
            <View style={styles.tipCard}>
              <View style={styles.tipHeader}>
                <Ionicons name="sparkles" size={16} color="#f59e0b" />
                <Text style={styles.tipTitle}>Seller tips ✨</Text>
                <Pressable onPress={dismissTip} hitSlop={8}>
                  <Ionicons name="close" size={18} color="#9a9a9a" />
                </Pressable>
              </View>
              <Text style={styles.tipBody}>
                • Use clear, well-lit photos — listings with photos get 3× more clicks.{'\n'}
                • AI can write your description and suggest a price — tap "Add Product ✨" to try it.{'\n'}
                • Be specific in your product name (size, colour, material) for better search hits.
              </Text>
            </View>
          )}

          <Pressable
            onPress={() => router.push('/seller/add-product' as never)}
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.9 }]}
          >
            <Ionicons name="sparkles-outline" size={16} color="#fff" />
            <Text style={styles.addBtnText}>Add Product with AI ✨</Text>
          </Pressable>

          <Text style={styles.section}>{editingId ? 'Edit product' : 'Quick add (no AI)'}</Text>
          <View style={styles.form}>
            <Field label="Name" value={name} onChangeText={setName} />
            <Field label="Price (TRY)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
            <Field label="Category" value={category} onChangeText={setCategory} />
            <Field label="Image URL" value={imageUrl} onChangeText={setImageUrl} autoCapitalize="none" />
            <Field label="Description" value={description} onChangeText={setDescription} multiline />
            <View style={styles.formActions}>
              {editingId ? (
                <Pressable onPress={resetForm} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Cancel edit</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={submitProduct}
                disabled={saving}
                style={({ pressed }) => [styles.purpleBtn, pressed && { opacity: 0.9 }, saving && { opacity: 0.6 }]}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.purpleBtnText}>{editingId ? 'Save changes' : 'Publish product'}</Text>
                )}
              </Pressable>
            </View>
          </View>

          {/* Seller Orders */}
          <Text style={styles.section}>Incoming Orders</Text>
          {loadingOrders ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginHorizontal: 20, marginBottom: 16 }} />
          ) : sellerOrders.length === 0 ? (
            <Text style={[styles.muted, styles.listPad, { marginBottom: 16 }]}>
              No orders yet. Orders will appear here once buyers purchase your products.
            </Text>
          ) : (
            sellerOrders.map((order) => {
              const isPending = ['pending', 'processing', 'confirmed'].includes(
                String(order.status ?? '').toLowerCase(),
              );
              return (
                <View key={String(order.id)} style={[styles.orderRow, styles.listPad]}>
                  <View style={styles.orderInfo}>
                    <Text style={styles.orderId}>#ORD-{order.id}</Text>
                    <Text style={styles.orderStatus}>{String(order.status ?? 'pending')}</Text>
                    {typeof order.total === 'number' ? (
                      <Text style={styles.orderTotal}>
                        ₺{Number(order.total).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </Text>
                    ) : null}
                  </View>
                  {isPending ? (
                    <Pressable
                      onPress={() => setReadyModalOrderId(order.id)}
                      style={({ pressed }) => [styles.readyBtn, pressed && { opacity: 0.8 }]}
                    >
                      <Text style={styles.readyBtnText}>Mark Ready</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          )}

          <Text style={styles.section}>Your listings</Text>
          {products.length === 0 ? (
            <Text style={[styles.muted, styles.listPad]}>No products yet — add your first piece above.</Text>
          ) : (
            products.map((item) => {
              const uri = getProductImage(item);
              return (
                <View key={String(item.id)} style={[styles.row, styles.listPad]}>
                  {uri ? (
                    <Image source={{ uri }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, styles.thumbPh]}>
                      <Ionicons name="image-outline" size={20} color="#888" />
                    </View>
                  )}
                  <View style={styles.rowText}>
                    <Text style={styles.pName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.pPrice}>{formatPrice(Number(item.price))}</Text>
                  </View>
                  <Pressable onPress={() => startEdit(item)} style={styles.iconHit}>
                    <Ionicons name="create-outline" size={22} color={COLORS.primary} />
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(item)} style={styles.iconHit}>
                    <Ionicons name="trash-outline" size={22} color={COLORS.danger} />
                  </Pressable>
                </View>
              );
            })
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Mark as Ready Modal */}
      <Modal
        visible={readyModalOrderId != null}
        transparent
        animationType="slide"
        onRequestClose={() => setReadyModalOrderId(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setReadyModalOrderId(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Set Pickup Window</Text>
            <Text style={styles.modalSub}>
              The buyer will receive an email with these pickup hours.
            </Text>
            <View style={styles.modalRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalLabel}>Available from</Text>
                <TextInput
                  style={styles.modalInput}
                  value={pickupFrom}
                  onChangeText={setPickupFrom}
                  placeholder="09:00"
                  placeholderTextColor="#555"
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalLabel}>Available until</Text>
                <TextInput
                  style={styles.modalInput}
                  value={pickupTo}
                  onChangeText={setPickupTo}
                  placeholder="18:00"
                  placeholderTextColor="#555"
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            </View>
            <Pressable
              onPress={() => void handleNotifyReady()}
              disabled={notifying}
              style={({ pressed }) => [styles.purpleBtn, pressed && { opacity: 0.9 }, notifying && { opacity: 0.6 }]}
            >
              {notifying ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.purpleBtnText}>Notify Buyer</Text>
              )}
            </Pressable>
            <Pressable onPress={() => setReadyModalOrderId(null)} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function Field({
  label,
  multiline,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  keyboardType?: 'decimal-pad' | 'default';
  autoCapitalize?: 'none' | 'sentences';
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor="#666"
        style={[styles.input, multiline && styles.inputMulti]}
        multiline={multiline}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  top: { paddingHorizontal: 20, paddingBottom: 8 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  welcome: { color: COLORS.textMuted, marginTop: 4, fontSize: 15 },
  shopMeta: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  warn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#2a2410',
    borderWidth: 1,
    borderColor: '#5c4a12',
  },
  warnText: { flex: 1, color: '#fde68a', fontSize: 13 },
  statsRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  statNum: { color: COLORS.text, fontSize: 28, fontWeight: '900' },
  statLabel: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, fontWeight: '600' },
  section: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginHorizontal: 20,
    marginBottom: 10,
  },
  form: {
    marginHorizontal: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 24,
  },
  field: { marginBottom: 14 },
  fieldLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 15,
    backgroundColor: '#0f0f0f',
  },
  inputMulti: { minHeight: 88, textAlignVertical: 'top' },
  formActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8, alignItems: 'center' },
  purpleBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 160,
    alignItems: 'center',
  },
  purpleBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 14 },
  listPad: { marginHorizontal: 20, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 10,
  },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: '#222' },
  thumbPh: { alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  pName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  pPrice: { color: COLORS.primary, fontSize: 14, fontWeight: '800', marginTop: 4 },
  iconHit: { padding: 8 },
  muted: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', marginHorizontal: 20 },
  tipCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#1a1500',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#5c4a12',
    padding: 14,
    gap: 8,
  },
  tipHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipTitle: { flex: 1, color: '#f59e0b', fontWeight: '800', fontSize: 14 },
  tipBody: { color: '#c0a060', fontSize: 13, lineHeight: 20 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingVertical: 14,
    borderRadius: 14,
  },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },

  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
    marginBottom: 10,
  },
  orderInfo: { flex: 1, gap: 4 },
  orderId: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  orderStatus: { color: COLORS.textMuted, fontSize: 12, textTransform: 'capitalize' },
  orderTotal: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
  readyBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  readyBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#141414',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    gap: 16,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#333',
    marginBottom: 8,
  },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  modalSub: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20 },
  modalRow: { flexDirection: 'row', gap: 14 },
  modalLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 16,
    backgroundColor: '#0f0f0f',
  },
  modalCancel: { alignItems: 'center', paddingVertical: 8 },
  modalCancelText: { color: COLORS.textMuted, fontSize: 15, fontWeight: '600' },
  blocked: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  blockedTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  blockedBody: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 22 },
});
