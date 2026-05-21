/**
 * app/wishlist.tsx — Saved favourites (stack screen, not a tab)
 * Fetches GET /api/wishlist/ with JWT; two-column grid like Home; remove via DELETE.
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWishlist } from '@/context/WishlistContext';
import { api, ApiError, getProductImage, type Product, type WishlistItem } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#ffffff',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  textOnLight: '#0a0a0a',
  textOnLightMuted: '#5b5b5b',
  primary: '#7C3AED',
};

const SCREEN_WIDTH = Dimensions.get('window').width;
const GUTTER = 16;
const COLUMN_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - GUTTER * 2 - COLUMN_GAP) / 2;
const CARD_IMAGE_HEIGHT = CARD_WIDTH;

function formatPrice(price: number | undefined | null): string {
  if (price === undefined || price === null || Number.isNaN(Number(price))) return '—';
  const n = Number(price);
  return `₺${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export default function WishlistScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { loadWishlist } = useWishlist();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (auth.status !== 'authenticated') {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const data = await api.getWishlist(controller.signal);
      if (!controller.signal.aborted) setItems(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Something went wrong';
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [auth.status]);

  useFocusEffect(
    useCallback(() => {
      void loadWishlist();
      load();
      return () => abortRef.current?.abort();
    }, [load, loadWishlist]),
  );

  const onRefresh = useCallback(() => {
    load(true);
  }, [load]);

  async function removeItem(wishlistRowId: number | string) {
    const prevItems = items;
    setItems((prev) => prev.filter((w) => String(w.id) !== String(wishlistRowId)));
    try {
      await api.removeWishlistItem(wishlistRowId);
      void loadWishlist();
    } catch {
      setItems(prevItems);
      setError('Could not remove item. Pull to refresh and try again.');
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
      <SafeAreaView style={styles.safe} edges={[]}>
        <View style={styles.guestBox}>
          <Ionicons name="heart-dislike-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.guestTitle}>Sign in to view your wishlist</Text>
          <Text style={styles.guestBody}>
            Save runway finds and come back anytime — your favourites sync to your account.
          </Text>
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

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      {loading ? (
        <View style={styles.headerLoading}>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      ) : null}

      {error ? (
        <View style={styles.errBanner}>
          <Ionicons name="alert-circle-outline" size={18} color="#fca5a5" />
          <Text style={styles.errText}>{error}</Text>
          <Pressable onPress={() => load()} hitSlop={8}>
            <Text style={styles.retry}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="heart-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Your wishlist is empty</Text>
          <Text style={styles.emptyBody}>Start saving pieces you love.</Text>
          <Pressable
            onPress={() => router.push('/' as never)}
            style={({ pressed }) => [styles.secondaryBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.secondaryBtnText}>Browse the feed</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(w) => String(w.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.text}
              colors={[COLORS.primary]}
            />
          }
          renderItem={({ item, index }) => (
            <WishCard
              item={item}
              isRightColumn={index % 2 === 1}
              onOpenProduct={() => {
                const pid = item.product_id ?? item.product?.id;
                if (pid != null) router.push(`/product/${pid}` as never);
              }}
              onRemove={() => removeItem(item.id)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

function WishCard({
  item,
  isRightColumn,
  onOpenProduct,
  onRemove,
}: {
  item: WishlistItem;
  isRightColumn: boolean;
  onOpenProduct: () => void;
  onRemove: () => void;
}) {
  const product = item.product as Product | undefined;
  const name = product?.name ?? 'Product';
  const price = product?.price;
  const uri = product ? getProductImage(product) : null;

  return (
    <View style={[styles.cardWrap, { marginLeft: isRightColumn ? COLUMN_GAP : 0 }]}>
      <View style={styles.card}>
        <Pressable onPress={onOpenProduct} style={({ pressed }) => [pressed && styles.cardPressed]}>
          <View style={styles.cardImageWrap}>
            {uri ? (
              <Image source={{ uri }} style={styles.cardImage} resizeMode="cover" />
            ) : (
              <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
                <Ionicons name="image-outline" size={28} color={COLORS.textOnLightMuted} />
              </View>
            )}
          </View>
        </Pressable>
        <Pressable
          onPress={onRemove}
          style={({ pressed }) => [styles.heartBtn, pressed && { opacity: 0.85 }]}
          hitSlop={10}
        >
          <Ionicons name="heart" size={20} color="#E53935" />
        </Pressable>
        <Pressable onPress={onOpenProduct} style={({ pressed }) => [styles.cardBody, pressed && styles.cardPressed]}>
          <Text style={styles.cardName} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.cardPrice}>{formatPrice(price)}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerLoading: {
    position: 'absolute',
    top: 8,
    right: GUTTER,
    zIndex: 10,
  },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: GUTTER,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#2a1212',
    borderWidth: 1,
    borderColor: '#5c2020',
  },
  errText: { flex: 1, color: '#fca5a5', fontSize: 13 },
  retry: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  gridContent: { paddingHorizontal: GUTTER, paddingBottom: 32 },
  row: { marginBottom: 12 },
  cardWrap: { width: CARD_WIDTH },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e8e8e8',
    position: 'relative',
  },
  cardPressed: { opacity: 0.92 },
  cardImageWrap: { position: 'relative' },
  cardImage: { width: '100%', height: CARD_IMAGE_HEIGHT, backgroundColor: '#f3f3f3' },
  cardImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  heartBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10,10,10,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  cardBody: { paddingHorizontal: 12, paddingVertical: 12 },
  cardName: { color: COLORS.textOnLight, fontSize: 14, fontWeight: '700', lineHeight: 18 },
  cardPrice: { color: COLORS.textOnLight, fontSize: 15, fontWeight: '800', marginTop: 6 },
  guestBox: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  guestTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  guestBody: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  purpleBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 999,
  },
  purpleBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  emptyWrap: {
    flex: 1,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  emptyBody: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center' },
  secondaryBtn: {
    marginTop: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 15 },
});
