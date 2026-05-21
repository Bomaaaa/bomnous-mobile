import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWishlist } from '@/context/WishlistContext';
import { api, ApiError, getProductImage, type Product, type Shop } from '@/lib/api';
import { canOpenShop, getShopLabel, getShopRouteId } from '@/lib/shopNav';
import { useAuth } from '@/lib/auth';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#ffffff',
  surfaceMuted: '#141414',
  card: '#111111',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  textOnLight: '#0a0a0a',
  textOnLightMuted: '#5b5b5b',
  primary: '#7C3AED',
  primaryDim: '#2a1d49',
};

const CATEGORIES = ['All', 'Women', 'Men', 'Children', 'Trending', 'Just Dropped', 'Sale'] as const;
type Category = (typeof CATEGORIES)[number];

const { width: SCREEN_W } = Dimensions.get('window');
const GUTTER = 16;
const COL_GAP = 12;
const CARD_W = (SCREEN_W - GUTTER * 2 - COL_GAP) / 2;
const CARD_IMG_H = Math.round(CARD_W * 1.2);
const TREND_W = Math.round(SCREEN_W * 0.38);
const TREND_IMG_H = Math.round(TREND_W * 1.2);
const HOME_PREVIEW_LIMIT = 12;
const SHOP_CARD_W = Math.round(SCREEN_W * 0.42);

function formatPrice(p: number | undefined | null): string {
  if (p == null || Number.isNaN(Number(p))) return '—';
  return `₺${Number(p).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function matchesCategory(product: Product, cat: Category): boolean {
  if (cat === 'All') return true;
  if (cat === 'Sale') {
    return (
      Boolean((product as Record<string, unknown>).on_sale) ||
      Boolean((product as Record<string, unknown>).discount)
    );
  }
  if (cat === 'Trending') return true; // show all, sorted by implicit rank
  if (cat === 'Just Dropped') return true; // filtered after sort by date
  if (cat === 'Children') {
    const c = (product.category ?? '').toString().toLowerCase();
    return (
      c.includes('child') ||
      c.includes('kid') ||
      c.includes('baby') ||
      c.includes('boy') ||
      c.includes('girl')
    );
  }
  return (product.category ?? '').toString().toLowerCase().includes(cat.toLowerCase());
}

function shopRouteId(shop: Shop): string {
  if (shop.owner_id != null) return String(shop.owner_id);
  return String(shop.id);
}

function shopCity(location: string | undefined): string {
  if (!location) return 'North Cyprus';
  const part = location.split('—')[0]?.trim();
  return part || location;
}

/** Mix categories so Home surfaces outfit variety (survey: more different looks). */
function buildVarietyRail(products: Product[], limit = 12): Product[] {
  const buckets = new Map<string, Product[]>();
  for (const p of products) {
    const cat = (p.category ?? 'other').toString().toLowerCase();
    if (!buckets.has(cat)) buckets.set(cat, []);
    buckets.get(cat)!.push(p);
  }
  const keys = [...buckets.keys()];
  if (!keys.length) return [];
  const out: Product[] = [];
  let round = 0;
  while (out.length < limit && round < 40) {
    for (const k of keys) {
      const list = buckets.get(k)!;
      if (!list.length) continue;
      const item = list[round % list.length];
      if (!out.some((x) => x.id === item.id)) out.push(item);
      if (out.length >= limit) break;
    }
    round += 1;
  }
  return out;
}

export default function HomeScreen() {
  const router = useRouter();
  const auth = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const { isWishlisted, toggleWishlist } = useWishlist();

  const abortRef = useRef<AbortController | null>(null);

  const loadHome = useCallback(async (isRefresh = false) => {
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [productData, shopData] = await Promise.all([
        api.getProducts(c.signal),
        api.getAllShops(c.signal).catch(() => [] as Shop[]),
      ]);
      if (!c.signal.aborted) {
        setProducts(productData);
        setShops(shopData.slice(0, 16));
      }
    } catch (err) {
      if (c.signal.aborted) return;
      setError(
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Something went wrong',
      );
    } finally {
      if (!c.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadHome();
    return () => abortRef.current?.abort();
  }, [loadHome]);

  const onToggleWishlist = useCallback(
    async (product: Product) => {
      if (auth.status !== 'authenticated') {
        Alert.alert('Sign in', 'Save to wishlist requires an account.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Sign in', onPress: () => router.push('/auth/login' as never) },
        ]);
        return;
      }
      try {
        await toggleWishlist(product.id);
      } catch {
        Alert.alert('Wishlist', 'Could not update wishlist. Please try again.');
      }
    },
    [auth.status, toggleWishlist, router],
  );

  const trending = useMemo(() => products.slice(0, 10), [products]);

  const justDropped = useMemo(
    () =>
      [...products]
        .sort((a, b) => {
          const da = a.created_at ? new Date(a.created_at).getTime() : 0;
          const db = b.created_at ? new Date(b.created_at).getTime() : 0;
          return db - da;
        })
        .slice(0, 10),
    [products],
  );

  const varietyOutfits = useMemo(() => buildVarietyRail(products, 12), [products]);

  const categoryPreview = useMemo(() => {
    let list = products.filter((p) => matchesCategory(p, selectedCategory));
    if (selectedCategory === 'Just Dropped') {
      list = [...list].sort((a, b) => {
        const da = a.created_at ? new Date(a.created_at).getTime() : 0;
        const db = b.created_at ? new Date(b.created_at).getTime() : 0;
        return db - da;
      });
    }
    return list.slice(0, HOME_PREVIEW_LIMIT);
  }, [products, selectedCategory]);

  const onRefresh = useCallback(() => loadHome(true), [loadHome]);

  const openProduct = useCallback(
    (item: Product) => router.push(`/product/${item.id}` as never),
    [router],
  );

  const openShopFromProduct = useCallback(
    (item: Product) => {
      const routeId = getShopRouteId(item);
      if (routeId) router.push(`/shop/${routeId}` as never);
    },
    [router],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>BOMNOUS</Text>
          <Text style={styles.brandTagline}>Local fashion · Many styles</Text>
        </View>
        <View style={styles.headerActions}>
          <Link href={'/wishlist' as never} asChild>
            <Pressable
              hitSlop={8}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="heart-outline" size={22} color={COLORS.text} />
            </Pressable>
          </Link>
          <Link href={'/cart' as never} asChild>
            <Pressable
              hitSlop={8}
              style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="bag-outline" size={22} color={COLORS.text} />
            </Pressable>
          </Link>
        </View>
      </View>

      {loading ? (
        <SkeletonGrid />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadHome()} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.text}
              colors={[COLORS.primary]}
            />
          }
        >
          <View style={styles.hero}>
            <View style={styles.heroPurpleAccent} />
            <Text style={styles.heroLabel}>NORTH CYPRUS MARKETPLACE</Text>
            <Text style={styles.heroTitle}>Every style.{'\n'}One place.</Text>
            <Text style={styles.heroSub}>
              Survey feedback asked for more variety of outfits — Bomnous brings women's, men's,
              kids and occasion looks from local shops into one app.
            </Text>
            <View style={styles.heroBtnRow}>
              <Pressable
                onPress={() => router.push('/stylist' as never)}
                style={({ pressed }) => [styles.heroBtn, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="sparkles" size={15} color="#fff" />
                <Text style={styles.heroBtnText}>Ask AI Stylist</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/shops' as never)}
                style={({ pressed }) => [styles.heroBtnOutline, pressed && { opacity: 0.85 }]}
              >
                <Ionicons name="storefront-outline" size={15} color={COLORS.primary} />
                <Text style={styles.heroBtnOutlineText}>Browse Shops</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.surveyBanner}>
            <Ionicons name="people-outline" size={18} color={COLORS.primary} />
            <View style={styles.surveyBannerText}>
              <Text style={styles.surveyBannerTitle}>Built from real user research</Text>
              <Text style={styles.surveyBannerSub}>
                Shoppers wanted wider outfit variety — not another single-style feed. Explore different
                looks across {shops.length > 0 ? shops.length : 'many'} local boutiques.
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/product/tryon' as never)}
            style={({ pressed }) => [styles.tryOnCard, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.tryOnLeft}>
              <View style={styles.tryOnIconWrap}>
                <Ionicons name="sparkles" size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.tryOnTitle}>See It On You</Text>
                <Text style={styles.tryOnSub}>AI-powered virtual try-on</Text>
              </View>
            </View>
            <View style={styles.tryOnCta}>
              <Text style={styles.tryOnCtaText}>Try Now</Text>
              <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
            </View>
          </Pressable>

          {shops.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeadRow}>
                <View>
                  <Text style={styles.sectionLabel}>LOCAL SHOPS</Text>
                  <Text style={styles.sectionTitle}>Boutiques near you</Text>
                </View>
                <Pressable onPress={() => router.push('/shops' as never)} hitSlop={8}>
                  <Text style={styles.sectionLink}>See all</Text>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.trendScroll}
              >
                {shops.map((shop) => (
                  <Pressable
                    key={String(shop.id)}
                    onPress={() => router.push(`/shop/${shopRouteId(shop)}` as never)}
                    style={({ pressed }) => [styles.shopCard, pressed && { opacity: 0.88 }]}
                  >
                    <View style={styles.shopCardIcon}>
                      <Ionicons name="storefront" size={22} color={COLORS.primary} />
                    </View>
                    <Text style={styles.shopCardName} numberOfLines={2}>
                      {shop.name}
                    </Text>
                    <Text style={styles.shopCardCity} numberOfLines={1}>
                      {shopCity(shop.location)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <CategoryRail selected={selectedCategory} onSelect={setSelectedCategory} />

          {trending.length > 0 ? (
            <ProductRail
              label="TRENDING"
              title="Popular this week"
              products={trending}
              onProductPress={openProduct}
            />
          ) : null}

          {varietyOutfits.length > 0 ? (
            <ProductRail
              label="VARIETY"
              title="Different outfits, one scroll"
              subtitle="Women · Men · Kids · Occasion"
              products={varietyOutfits}
              onProductPress={openProduct}
            />
          ) : null}

          {justDropped.length > 0 ? (
            <ProductRail
              label="NEW"
              title="Just dropped"
              products={justDropped}
              onProductPress={openProduct}
            />
          ) : null}

          <View style={styles.discoverHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionLabel}>YOUR PICKS</Text>
              <Text style={styles.sectionTitle}>
                {selectedCategory === 'All' ? 'Featured pieces' : `${selectedCategory} highlights`}
              </Text>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/search' as never)} hitSlop={8}>
              <Text style={styles.sectionLink}>Search all</Text>
            </Pressable>
          </View>

          {categoryPreview.length === 0 ? (
            <EmptyState category={selectedCategory} />
          ) : (
            <View style={styles.previewGrid}>
              {categoryPreview.map((item, index) => (
                <ProductCard
                  key={String(item.id)}
                  product={item}
                  isRightColumn={index % 2 === 1}
                  onPress={() => openProduct(item)}
                  wishlisted={isWishlisted(item.id)}
                  onToggleWishlist={() => onToggleWishlist(item)}
                  onShopPress={canOpenShop(item) ? () => openShopFromProduct(item) : undefined}
                />
              ))}
            </View>
          )}

          <Pressable
            onPress={() => router.push('/(tabs)/search' as never)}
            style={({ pressed }) => [styles.exploreAllBtn, pressed && { opacity: 0.88 }]}
          >
            <Ionicons name="search" size={18} color="#fff" />
            <Text style={styles.exploreAllText}>Explore full catalog in Search</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function ProductRail({
  label,
  title,
  subtitle,
  products,
  onProductPress,
}: {
  label: string;
  title: string;
  subtitle?: string;
  products: Product[];
  onProductPress: (p: Product) => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeadRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionLabel}>{label}</Text>
          <Text style={styles.sectionTitle}>{title}</Text>
          {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.trendScroll}
      >
        {products.map((p) => {
          const uri = getProductImage(p);
          return (
            <Pressable
              key={String(p.id)}
              onPress={() => onProductPress(p)}
              style={({ pressed }) => [styles.trendCard, pressed && { opacity: 0.88 }]}
            >
              <View style={styles.trendImgWrap}>
                {uri ? (
                  <Image source={{ uri }} style={styles.trendImg} resizeMode="cover" />
                ) : (
                  <View style={[styles.trendImg, styles.trendImgPh]}>
                    <Ionicons name="image-outline" size={20} color={COLORS.textMuted} />
                  </View>
                )}
              </View>
              <Text style={styles.trendName} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={styles.trendPrice}>{formatPrice(p.price)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function CategoryRail({
  selected,
  onSelect,
}: {
  selected: Category;
  onSelect: (c: Category) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.railContent}
      style={styles.rail}
    >
      {CATEGORIES.map((c) => {
        const active = c === selected;
        return (
          <Pressable
            key={c}
            onPress={() => onSelect(c)}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && !active && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function ProductCard({
  product,
  onPress,
  isRightColumn,
  wishlisted,
  onToggleWishlist,
  onShopPress,
}: {
  product: Product;
  onPress: () => void;
  isRightColumn: boolean;
  wishlisted: boolean;
  onToggleWishlist: () => void;
  onShopPress?: () => void;
}) {
  const uri = getProductImage(product);
  const shopLabel = getShopLabel(product);
  const showShopPill = shopLabel && canOpenShop(product);
  const isEditorsPick = Number(product.id) % 7 === 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { marginLeft: isRightColumn ? COL_GAP : 0 },
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardImgWrap}>
        {uri ? (
          <Image source={{ uri }} style={styles.cardImg} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImg, styles.cardImgPh]}>
            <Ionicons name="image-outline" size={28} color={COLORS.textOnLightMuted} />
          </View>
        )}
        <Pressable
          onPress={onToggleWishlist}
          hitSlop={8}
          style={styles.cardHeart}
        >
          <Ionicons
            name={wishlisted ? 'heart' : 'heart-outline'}
            size={17}
            color={wishlisted ? '#E53935' : '#ffffff'}
          />
        </Pressable>
        {isEditorsPick ? (
          <View style={styles.editorsBadge}>
            <Text style={styles.editorsBadgeText}>Editor's Pick</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.cardBody}>
        {product.category ? (
          <Text style={styles.cardCategory} numberOfLines={1}>
            {String(product.category).toUpperCase()}
          </Text>
        ) : null}
        <Text style={styles.cardName} numberOfLines={2}>{product.name}</Text>
        <Text style={styles.cardPrice}>{formatPrice(product.price)}</Text>
        {showShopPill ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              onShopPress?.();
            }}
            style={({ pressed }) => [styles.soldByPill, pressed && { opacity: 0.7 }]}
            hitSlop={4}
          >
            <Ionicons name="storefront-outline" size={10} color={COLORS.primary} />
            <Text style={styles.soldByText} numberOfLines={1}>
              Sold by {shopLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

function SkeletonGrid() {
  const items = Array.from({ length: 6 }, (_, i) => i);
  return (
    <ScrollView contentContainerStyle={styles.skeletonWrap} showsVerticalScrollIndicator={false}>
      <View style={styles.skeletonHero} />
      <View style={styles.skeletonRail}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={styles.skeletonChip} />)}
      </View>
      <View style={styles.skeletonGrid}>
        {items.map((i) => (
          <View key={i} style={[styles.skeletonCard, { marginLeft: i % 2 === 1 ? COL_GAP : 0 }]}>
            <View style={styles.skeletonImg} />
            <View style={styles.skeletonLineShort} />
            <View style={styles.skeletonLine} />
            <View style={styles.skeletonLineShort} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.stateBox}>
      <Ionicons name="cloud-offline-outline" size={40} color={COLORS.textMuted} />
      <Text style={styles.stateTitle}>Can't reach the runway</Text>
      <Text style={styles.stateMsg}>{message}</Text>
      <Pressable
        onPress={onRetry}
        style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.85 }]}
      >
        <Text style={styles.retryBtnText}>Try again</Text>
      </Pressable>
    </View>
  );
}

function EmptyState({ category }: { category: Category }) {
  return (
    <View style={styles.stateBox}>
      <Ionicons name="sparkles-outline" size={40} color={COLORS.textMuted} />
      <Text style={styles.stateTitle}>Nothing here yet</Text>
      <Text style={styles.stateMsg}>
        {category === 'All'
          ? 'Pull down to refresh and check back soon.'
          : `No ${category.toLowerCase()} pieces available right now.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    paddingHorizontal: GUTTER,
    paddingTop: 8,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { color: COLORS.text, fontSize: 22, fontWeight: '800', letterSpacing: 3 },
  brandTagline: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 2,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  // Hero
  hero: {
    marginHorizontal: GUTTER,
    marginTop: 4,
    marginBottom: 12,
    backgroundColor: '#0f0a1a',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2a1d49',
    padding: 24,
    overflow: 'hidden',
  },
  heroPurpleAccent: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: COLORS.primary,
    opacity: 0.12,
  },
  heroLabel: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 8,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  heroSub: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    maxWidth: 240,
  },
  heroBtnRow: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroBtnText: { color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
  heroBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroBtnOutlineText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },

  // Try-On teaser
  tryOnCard: {
    marginHorizontal: GUTTER,
    marginBottom: 16,
    backgroundColor: '#0f0a1a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a1d49',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tryOnLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tryOnIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1a0f30',
    borderWidth: 1,
    borderColor: '#2a1d49',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tryOnTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  tryOnSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  tryOnCta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tryOnCtaText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },

  // Category rail
  rail: { flexGrow: 0 },
  railContent: {
    paddingHorizontal: GUTTER,
    paddingVertical: 4,
    gap: 8,
    paddingBottom: 14,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'transparent',
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },

  // Section
  section: { marginBottom: 20 },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    marginBottom: 14,
  },
  sectionLabel: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 3,
  },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },

  scrollContent: { paddingBottom: 40 },

  surveyBanner: {
    marginHorizontal: GUTTER,
    marginBottom: 14,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: '#3d2a6b',
  },
  surveyBannerText: { flex: 1 },
  surveyBannerTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  surveyBannerSub: { color: COLORS.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4 },

  shopCard: {
    width: SHOP_CARD_W,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shopCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1a0f30',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  shopCardName: { color: COLORS.text, fontSize: 14, fontWeight: '800', lineHeight: 18 },
  shopCardCity: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },

  sectionSubtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  sectionLink: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },

  discoverHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    paddingBottom: 14,
    gap: 12,
  },

  previewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: GUTTER,
    marginBottom: 8,
  },

  exploreAllBtn: {
    marginHorizontal: GUTTER,
    marginTop: 8,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 999,
  },
  exploreAllText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  // Trending row
  trendScroll: { paddingHorizontal: GUTTER, gap: 12 },
  trendCard: { width: TREND_W },
  trendImgWrap: {
    width: TREND_W,
    height: TREND_IMG_H,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
  },
  trendImg: { width: '100%', height: '100%' },
  trendImgPh: { alignItems: 'center', justifyContent: 'center' },
  trendName: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  trendPrice: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600', marginTop: 3 },

  row: { marginBottom: 14 },

  // Product card
  card: {
    width: CARD_W,
    marginBottom: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 3,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  cardImgWrap: { width: '100%', height: CARD_IMG_H, backgroundColor: '#f4f4f5', position: 'relative' },
  cardImg: { width: '100%', height: '100%' },
  cardImgPh: { alignItems: 'center', justifyContent: 'center' },
  cardHeart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 14, gap: 3 },
  cardCategory: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.textOnLightMuted,
    textTransform: 'uppercase',
  },
  cardName: { fontSize: 14, fontWeight: '500', color: COLORS.textOnLight, lineHeight: 18 },
  cardPrice: { fontSize: 15, fontWeight: '800', color: COLORS.textOnLight, marginTop: 2 },
  soldByPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#f0ebff',
    borderWidth: 1,
    borderColor: '#d4c7ff',
  },
  soldByText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    maxWidth: 90,
  },
  editorsBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 2,
  },
  editorsBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },

  // Skeleton
  skeletonWrap: { paddingBottom: 32 },
  skeletonHero: {
    marginHorizontal: GUTTER,
    marginTop: 4,
    marginBottom: 20,
    height: 180,
    borderRadius: 24,
    backgroundColor: COLORS.surfaceMuted,
  },
  skeletonRail: {
    flexDirection: 'row',
    paddingHorizontal: GUTTER,
    gap: 8,
    marginBottom: 20,
  },
  skeletonChip: { width: 72, height: 34, borderRadius: 999, backgroundColor: COLORS.surfaceMuted },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: GUTTER,
    rowGap: 14,
  },
  skeletonCard: {
    width: CARD_W,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    gap: 8,
  },
  skeletonImg: {
    width: '100%',
    height: CARD_IMG_H - 24,
    borderRadius: 14,
    backgroundColor: '#1f1f1f',
  },
  skeletonLine: { height: 12, borderRadius: 6, backgroundColor: '#1f1f1f' },
  skeletonLineShort: { height: 10, width: '55%', borderRadius: 5, backgroundColor: '#1f1f1f' },

  // States
  stateBox: {
    flex: 1,
    minHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 8,
  },
  stateTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 6 },
  stateMsg: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  retryBtnText: { color: '#fff', fontWeight: '700', letterSpacing: 0.3 },
});
