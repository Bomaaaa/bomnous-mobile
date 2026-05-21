/**
 * app/shop/[id].tsx — Seller shop page
 * Displays a seller's shop info and a Pinterest-style grid of their products.
 * The [id] param is the seller's user ID (seller_id on Product).
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWishlist } from '@/context/WishlistContext';
import { api, ApiError, getProductImage, type Product, type Shop } from '@/lib/api';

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
};

const { width: SCREEN_W } = Dimensions.get('window');
const GUTTER = 16;
const COL_GAP = 10;
const CARD_W = (SCREEN_W - GUTTER * 2 - COL_GAP) / 2;
const CARD_IMG_H = Math.round(CARD_W * 1.3);

function formatPrice(p: number | undefined | null): string {
  if (p == null || Number.isNaN(Number(p))) return '—';
  return `₺${Number(p).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export default function ShopScreen() {
  const router = useRouter();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const sellerId = Array.isArray(rawId) ? rawId[0] : rawId;
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (!sellerId) return;
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    setLoading(true);
    setError(null);
    try {
      let shopInfo = await api.getShopBySellerId(sellerId, c.signal).catch(() => null);
      if (!shopInfo) {
        shopInfo = await api.getShopById(sellerId, c.signal).catch(() => null);
      }
      let productList: Product[] = [];
      if (shopInfo?.id != null) {
        productList = await api.getShopProducts(shopInfo.id, c.signal);
      } else {
        productList = await api.getProductsBySeller(sellerId, c.signal);
      }
      if (c.signal.aborted) return;
      setShop(shopInfo);
      setProducts(productList);
    } catch (e) {
      if (c.signal.aborted) return;
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load shop');
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const shopName = shop?.name ?? `Shop #${sellerId}`;
  const shopDesc = shop?.description;

  const renderItem = useCallback(
    ({ item, index }: { item: Product; index: number }) => (
      <ShopProductCard
        product={item}
        isRightColumn={index % 2 === 1}
        wishlisted={isWishlisted(item.id)}
        onToggleWishlist={() => void toggleWishlist(item.id)}
        onPress={() => router.push(`/product/${item.id}` as never)}
      />
    ),
    [router, isWishlisted, toggleWishlist],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: shopName,
          headerStyle: { backgroundColor: '#0a0a0a' },
          headerTintColor: '#ffffff',
          headerBackTitle: 'Back',
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading shop…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.errorTitle}>Could not load shop</Text>
          <Text style={styles.errorMsg}>{error}</Text>
          <Pressable
            onPress={() => void load()}
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.88 }]}
          >
            <Text style={styles.retryBtnText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
          renderItem={renderItem}
          extraData={isWishlisted}
          ListHeaderComponent={
            <View style={styles.shopHero}>
              <View style={styles.shopAvatar}>
                <Ionicons name="storefront" size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.shopName}>{shopName}</Text>
              {shopDesc ? (
                <Text style={styles.shopDesc}>{shopDesc}</Text>
              ) : null}
              {shop?.location ? (
                <View style={styles.shopLocation}>
                  <Ionicons name="location-outline" size={14} color={COLORS.textMuted} />
                  <Text style={styles.shopLocationText}>{shop.location}</Text>
                </View>
              ) : null}
              <View style={styles.shopMeta}>
                <View style={styles.shopMetaChip}>
                  <Ionicons name="cube-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.shopMetaText}>{products.length} products</Text>
                </View>
                {shop?.whatsapp ? (
                  <View style={styles.shopMetaChip}>
                    <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
                    <Text style={styles.shopMetaText}>WhatsApp</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.gridLabel}>All Products</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="cube-outline" size={44} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No products yet</Text>
              <Text style={styles.emptyMsg}>This seller hasn't listed any products.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

function ShopProductCard({
  product,
  onPress,
  isRightColumn,
  wishlisted,
  onToggleWishlist,
}: {
  product: Product;
  onPress: () => void;
  isRightColumn: boolean;
  wishlisted: boolean;
  onToggleWishlist: () => void;
}) {
  const uri = getProductImage(product);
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
        <Pressable onPress={onToggleWishlist} hitSlop={8} style={styles.cardHeart}>
          <Ionicons
            name={wishlisted ? 'heart' : 'heart-outline'}
            size={16}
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 32,
  },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },
  errorTitle: { color: COLORS.text, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  errorMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 999,
    marginTop: 8,
  },
  retryBtnText: { color: '#fff', fontWeight: '700' },
  shopHero: {
    paddingHorizontal: GUTTER,
    paddingTop: 20,
    paddingBottom: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 16,
  },
  shopAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1a0f30',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  shopName: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  shopDesc: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    maxWidth: 280,
  },
  shopLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  shopLocationText: { color: COLORS.textMuted, fontSize: 13 },
  shopMeta: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  shopMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  shopMetaText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  gridLabel: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    alignSelf: 'flex-start',
    marginTop: 20,
    letterSpacing: -0.2,
  },
  gridContent: { paddingHorizontal: GUTTER, paddingBottom: 40 },
  row: { marginBottom: 12 },
  card: {
    width: CARD_W,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 3,
  },
  cardPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  cardImgWrap: {
    width: '100%',
    height: CARD_IMG_H,
    backgroundColor: '#f4f4f5',
    position: 'relative',
  },
  cardImg: { width: '100%', height: '100%' },
  cardImgPh: { alignItems: 'center', justifyContent: 'center' },
  cardHeart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(10,10,10,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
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
  cardBody: { paddingHorizontal: 11, paddingTop: 10, paddingBottom: 12, gap: 3 },
  cardCategory: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    color: COLORS.textOnLightMuted,
  },
  cardName: { fontSize: 13, fontWeight: '600', color: COLORS.textOnLight, lineHeight: 17 },
  cardPrice: { fontSize: 14, fontWeight: '800', color: COLORS.textOnLight, marginTop: 2 },
  emptyBox: {
    flex: 1,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  emptyMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
