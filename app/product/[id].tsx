/**
 * app/product/[id].tsx — Product detail (mobile take on bomnousshop.vercel.app/product.html)
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { api, ApiError, getProductImage, type Product } from '@/lib/api';
import { canOpenShop, getShopLabel, getShopRouteId } from '@/lib/shopNav';
import { useAuth } from '@/lib/auth';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  sale: '#22c55e',
};

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const HERO_H = Math.min(Math.round(SCREEN_W * 1.15), Math.round(SCREEN_H * 0.52));
const RELATED_W = Math.round(SCREEN_W * 0.42);

function formatPrice(price: number | undefined | null): string {
  if (price === undefined || price === null || Number.isNaN(Number(price))) return '—';
  return `₺${Number(price).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function getShopName(p: Product): string {
  const raw = p.shop_name;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return 'Bomnous Shops';
}

function getCompareAt(p: Product): number | null {
  const v = (p as Record<string, unknown>).compare_at_price;
  if (v === undefined || v === null || Number.isNaN(Number(v))) return null;
  const n = Number(v);
  return n > 0 ? n : null;
}

function getDiscountPct(price: number, compareAt: number | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

export default function ProductDetailScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const auth = useAuth();
  const { incrementCartCount, refreshCartCount } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [wishBusy, setWishBusy] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setActionToast(msg);
    toastTimer.current = setTimeout(() => setActionToast(null), 2200);
  }, []);

  const load = useCallback(async () => {
    if (!id) {
      setError('Missing product');
      setLoading(false);
      return;
    }
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    setLoading(true);
    setError(null);
    try {
      const [p, all] = await Promise.all([
        api.getProduct(id, c.signal),
        api.getProducts(c.signal).catch(() => [] as Product[]),
      ]);
      if (!c.signal.aborted) {
        setProduct(p);
        setRelated(
          all.filter((x) => String(x.id) !== String(id)).slice(0, 8),
        );
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      if (c.signal.aborted) return;
      const msg =
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Something went wrong';
      setError(msg);
      setProduct(null);
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    return () => {
      abortRef.current?.abort();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [load]);

  const requireAuth = useCallback(
    (action: string) => {
      Alert.alert('Sign in', `${action} requires an account.`, [
        { text: 'Not now', style: 'cancel' },
        { text: 'Sign in', onPress: () => router.push('/auth/login' as never) },
      ]);
    },
    [router],
  );

  const onAddToCart = useCallback(async () => {
    if (!product) return;
    if (auth.status !== 'authenticated') {
      requireAuth('Adding to bag');
      return;
    }
    setCartBusy(true);
    try {
      await api.addToCart({ product_id: product.id, quantity: 1 });
      incrementCartCount();
      void refreshCartCount();
      showToast('Added to Bag!');
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not add to cart';
      Alert.alert('Cart', msg);
    } finally {
      setCartBusy(false);
    }
  }, [auth.status, product, requireAuth, showToast]);

  const onToggleWishlist = useCallback(async () => {
    if (!product) return;
    if (auth.status !== 'authenticated') {
      requireAuth('Saving to wishlist');
      return;
    }
    setWishBusy(true);
    const wasWishlisted = isWishlisted(product.id);
    try {
      await toggleWishlist(product.id);
      showToast(wasWishlisted ? 'Removed from wishlist' : 'Saved to wishlist');
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not save';
      Alert.alert('Wishlist', msg);
    } finally {
      setWishBusy(false);
    }
  }, [auth.status, product, requireAuth, showToast, toggleWishlist, isWishlisted]);

  const imageUri = product ? getProductImage(product) : null;
  const price = product ? Number(product.price) : 0;
  const compareAt = product ? getCompareAt(product) : null;
  const discount = product ? getDiscountPct(price, compareAt) : null;
  const category = product?.category ? String(product.category) : null;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: product?.name ? String(product.name) : 'Product',
      headerStyle: { backgroundColor: '#0a0a0a' },
      headerTintColor: '#ffffff',
      headerBackTitle: 'Back',
      headerRight: product
        ? () => (
            <Pressable
              onPress={() => void onToggleWishlist()}
              disabled={wishBusy}
              hitSlop={12}
              style={({ pressed }) => [{ paddingRight: 4 }, (pressed || wishBusy) && { opacity: 0.75 }]}
            >
              {wishBusy ? (
                <ActivityIndicator color={COLORS.primary} size="small" />
              ) : (
                <Ionicons
                  name={isWishlisted(product.id) ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isWishlisted(product.id) ? '#E53935' : COLORS.text}
                />
              )}
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, product, wishBusy, isWishlisted, onToggleWishlist]);

  return (
    <>
      <View style={styles.root}>
        {actionToast ? (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{actionToast}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerFill}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Fetching product details…</Text>
          </View>
        ) : error ? (
          <View style={styles.centerFill}>
            <Ionicons name="alert-circle-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.errTitle}>Could not load this product</Text>
            <Text style={styles.errMsg}>{error}</Text>
            <Pressable onPress={() => void load()} style={styles.retry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : product ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroWrap}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.heroImg} resizeMode="cover" />
              ) : (
                <View style={[styles.heroImg, styles.heroPlaceholder]}>
                  <Ionicons name="image-outline" size={48} color={COLORS.textMuted} />
                </View>
              )}
            </View>

            <View style={styles.body}>
              {category ? (
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryText}>{category}</Text>
                </View>
              ) : null}

              {product.brand ? (
                <Text style={styles.brand}>{String(product.brand).toUpperCase()}</Text>
              ) : null}

              <Text style={styles.name}>{product.name}</Text>

              <View style={styles.priceRow}>
                <Text style={styles.price}>{formatPrice(price)}</Text>
                {compareAt ? (
                  <Text style={styles.compareAt}>{formatPrice(compareAt)}</Text>
                ) : null}
                {discount ? (
                  <View style={styles.discountBadge}>
                    <Text style={styles.discountText}>{discount}% off</Text>
                  </View>
                ) : null}
              </View>

              {canOpenShop(product) ? (
                <Pressable
                  onPress={() => {
                    const routeId = getShopRouteId(product);
                    if (routeId) router.push(`/shop/${routeId}` as never);
                  }}
                  style={({ pressed }) => [styles.shopRow, styles.shopRowTappable, pressed && { opacity: 0.8 }]}
                >
                  <Ionicons name="storefront-outline" size={16} color={COLORS.primary} />
                  <Text style={styles.shopNameLink}>
                    Sold by {getShopLabel(product) ?? getShopName(product)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
                </Pressable>
              ) : (
                <View style={styles.shopRow}>
                  <Ionicons name="storefront-outline" size={16} color={COLORS.textMuted} />
                  <Text style={styles.shopName}>{getShopName(product)}</Text>
                </View>
              )}

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => void onAddToCart()}
                  disabled={cartBusy}
                  style={({ pressed }) => [
                    styles.cartBtn,
                    (pressed || cartBusy) && { opacity: 0.88 },
                  ]}
                >
                  {cartBusy ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="bag-outline" size={20} color="#fff" />
                      <Text style={styles.cartBtnText}>Add to cart</Text>
                    </>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => void onToggleWishlist()}
                  disabled={wishBusy}
                  style={({ pressed }) => [styles.wishBtn, (pressed || wishBusy) && { opacity: 0.75 }]}
                >
                  {wishBusy ? (
                    <ActivityIndicator color={COLORS.primary} />
                  ) : (
                    <Ionicons
                      name={isWishlisted(product.id) ? 'heart' : 'heart-outline'}
                      size={24}
                      color={isWishlisted(product.id) ? '#E53935' : COLORS.primary}
                    />
                  )}
                </Pressable>
              </View>

              {/* Virtual Try-On */}
              <Pressable
                onPress={() => router.push(`/product/tryon?id=${product.id}` as never)}
                style={({ pressed }) => [styles.tryOnBtn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="sparkles" size={18} color="#fff" />
                <Text style={styles.tryOnBtnText}>Virtual Try-On</Text>
              </Pressable>

              {product.seller_id != null ? (
                <Pressable
                  onPress={() => router.push(`/chat/${product.seller_id}` as never)}
                  style={({ pressed }) => [styles.chatBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="chatbubble-outline" size={18} color={COLORS.primary} />
                  <Text style={styles.chatBtnText}>Chat with seller</Text>
                </Pressable>
              ) : null}

              {(product.size || product.color) ? (
                <View style={styles.attrsRow}>
                  {product.size ? (
                    <View style={styles.attrChip}>
                      <Text style={styles.attrLabel}>SIZE</Text>
                      <Text style={styles.attrValue}>{String(product.size)}</Text>
                    </View>
                  ) : null}
                  {product.color ? (
                    <View style={styles.attrChip}>
                      <Text style={styles.attrLabel}>COLOR</Text>
                      <Text style={styles.attrValue}>{String(product.color)}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <Text style={styles.sectionTitle}>Description</Text>
              {product.description ? (
                <Text style={styles.desc}>{String(product.description)}</Text>
              ) : (
                <Text style={styles.descMuted}>No description for this piece yet.</Text>
              )}

              {related.length > 0 ? (
                <>
                  <View style={styles.relatedHeader}>
                    <Text style={styles.sectionTitle}>New products</Text>
                    <Pressable onPress={() => router.push('/' as never)} hitSlop={8}>
                      <Text style={styles.browseAll}>Browse all</Text>
                    </Pressable>
                  </View>
                  <FlatList
                    data={related}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item) => String(item.id)}
                    contentContainerStyle={styles.relatedList}
                    renderItem={({ item }) => {
                      const uri = getProductImage(item);
                      return (
                        <Pressable
                          onPress={() => router.push(`/product/${item.id}` as never)}
                          style={({ pressed }) => [styles.relatedCard, pressed && { opacity: 0.9 }]}
                        >
                          {uri ? (
                            <Image source={{ uri }} style={styles.relatedImg} resizeMode="cover" />
                          ) : (
                            <View style={[styles.relatedImg, styles.relatedPh]}>
                              <Ionicons name="image-outline" size={24} color={COLORS.textMuted} />
                            </View>
                          )}
                          <Text style={styles.relatedName} numberOfLines={2}>
                            {item.name}
                          </Text>
                          <Text style={styles.relatedPrice}>{formatPrice(item.price)}</Text>
                        </Pressable>
                      );
                    }}
                  />
                </>
              ) : null}
            </View>
          </ScrollView>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  safeTop: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 8 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  headerHeartBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10,10,10,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerHeartPlaceholder: { width: 40, height: 40 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,10,10,0.55)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backBtnPressed: { opacity: 0.7 },
  toast: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    zIndex: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  toastText: { color: COLORS.text, fontWeight: '700', fontSize: 14 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 48 },
  heroWrap: { width: SCREEN_W, height: HERO_H, backgroundColor: '#111' },
  heroImg: { width: '100%', height: '100%' },
  heroPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, paddingTop: 20 },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  categoryText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  brand: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  name: { color: COLORS.text, fontSize: 26, fontWeight: '800', lineHeight: 32, marginTop: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  price: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  compareAt: {
    color: COLORS.textMuted,
    fontSize: 16,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  discountBadge: {
    backgroundColor: '#142a14',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  discountText: { color: COLORS.sale, fontSize: 12, fontWeight: '800' },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  shopRowTappable: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#1a0f30',
    borderWidth: 1,
    borderColor: '#2a1d49',
  },
  shopName: { color: COLORS.textMuted, fontSize: 14, fontWeight: '500' },
  shopNameLink: { color: COLORS.primary, fontSize: 14, fontWeight: '600', flex: 1 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  cartBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 16,
    minHeight: 54,
  },
  cartBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  wishBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  tryOnBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1a0f30',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 13,
  },
  tryOnBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  chatBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 13,
  },
  chatBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  attrsRow: { flexDirection: 'row', gap: 10, marginTop: 16, flexWrap: 'wrap' },
  attrChip: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    minWidth: 80,
  },
  attrLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 3,
  },
  attrValue: { color: COLORS.text, fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 28, marginBottom: 8 },
  desc: { color: COLORS.textMuted, fontSize: 15, lineHeight: 22 },
  descMuted: { color: '#5b5b5b', fontSize: 14, fontStyle: 'italic' },
  relatedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  browseAll: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  relatedList: { gap: 12, paddingRight: 20 },
  relatedCard: { width: RELATED_W },
  relatedImg: { width: RELATED_W, height: Math.round(RELATED_W * 1.25), borderRadius: 12, backgroundColor: '#222' },
  relatedPh: { alignItems: 'center', justifyContent: 'center' },
  relatedName: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  relatedPrice: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginTop: 4 },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 10 },
  loadingText: { color: COLORS.textMuted, marginTop: 8, fontSize: 14 },
  errTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  errMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 999,
  },
  retryText: { color: '#fff', fontWeight: '700' },
});
