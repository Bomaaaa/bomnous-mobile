/**
 * app/(tabs)/search.tsx — SEARCH
 * AI-powered search with intent understanding (when GROQ key is set).
 * Category chips: All / Women / Men / Children / Trending / Just Dropped / Sale.
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWishlist } from '@/context/WishlistContext';
import { api, ApiError, getProductImage, type Product } from '@/lib/api';
import { canOpenShop, getShopLabel, getShopRouteId } from '@/lib/shopNav';
import { useAuth } from '@/lib/auth';
import { interpretSearchQuery } from '@/lib/stylist';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#ffffff',
  surfaceMuted: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  textOnLight: '#0a0a0a',
  textOnLightMuted: '#5b5b5b',
  primary: '#7C3AED',
};

const CATEGORIES = [
  'All',
  'Women',
  'Men',
  'Children',
  'Trending',
  'Just Dropped',
  'Sale',
] as const;
type Category = (typeof CATEGORIES)[number];

const SCREEN_WIDTH = Dimensions.get('window').width;
const GUTTER = 16;
const COLUMN_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - GUTTER * 2 - COLUMN_GAP) / 2;
const CARD_IMAGE_HEIGHT = Math.round(CARD_WIDTH * 1.25);
const SEARCH_DEBOUNCE_MS = 420;

function formatPrice(price: number | undefined | null): string {
  if (price === undefined || price === null || Number.isNaN(Number(price))) return '—';
  return `₺${Number(price).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function matchesCategory(product: Product, category: Category): boolean {
  if (category === 'All') return true;
  if (category === 'Sale') {
    return Boolean((product as Record<string, unknown>).on_sale) || Boolean((product as Record<string, unknown>).discount);
  }
  if (category === 'Trending' || category === 'Just Dropped') return true; // handled by API query
  if (category === 'Children') {
    const cat = (product.category ?? '').toString().toLowerCase();
    return (
      cat.includes('child') ||
      cat.includes('kid') ||
      cat.includes('baby') ||
      cat.includes('boy') ||
      cat.includes('girl')
    );
  }
  return (product.category ?? '').toString().toLowerCase().includes(category.toLowerCase());
}

function apiCategoryParam(category: Category): string | undefined {
  if (category === 'All' || category === 'Sale' || category === 'Trending' || category === 'Just Dropped') return undefined;
  if (category === 'Children') return 'children';
  return category.toLowerCase();
}

function isSortByNewest(category: Category): boolean {
  return category === 'Just Dropped';
}

export default function SearchScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiMode, setAiMode] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current); };
  }, [query]);

  const runSearch = useCallback(async () => {

    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    setLoading(true);
    setError(null);

    try {
      let effectiveQuery = debouncedQuery;

      // AI intent parsing for natural-language queries (>=3 words)
      if (debouncedQuery.split(/\s+/).length >= 3) {
        try {
          const interpreted = await interpretSearchQuery(debouncedQuery);
          if (interpreted !== debouncedQuery) {
            effectiveQuery = interpreted;
            setAiMode(true);
          } else {
            setAiMode(false);
          }
        } catch {
          setAiMode(false);
        }
      } else {
        setAiMode(false);
      }

      if (c.signal.aborted) return;

      let list: Product[];

      if (effectiveQuery.length === 0) {
        // No text query — fetch all products and let client-side matchesCategory filter
        list = await api.getProducts(c.signal);
      } else {
        const cat = apiCategoryParam(selectedCategory);
        list = await api.searchProducts(effectiveQuery, { signal: c.signal, category: cat });
      }

      if (!c.signal.aborted) {
        // Client-side sort for Just Dropped
        if (isSortByNewest(selectedCategory) && list.length > 0) {
          list = [...list].sort((a, b) => {
            const da = a.created_at ? new Date(a.created_at).getTime() : 0;
            const db = b.created_at ? new Date(b.created_at).getTime() : 0;
            return db - da;
          });
        }
        setResults(list);
      }
    } catch (err) {
      if (c.signal.aborted) return;
      setError(
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Something went wrong',
      );
      setResults([]);
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  }, [debouncedQuery, selectedCategory]);

  useEffect(() => {
    runSearch();
    return () => abortRef.current?.abort();
  }, [runSearch]);

  const filtered = useMemo(
    () => results.filter((p) => matchesCategory(p, selectedCategory)),
    [results, selectedCategory],
  );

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

  const renderItem = useCallback(
    ({ item, index }: { item: Product; index: number }) => (
      <ProductCard
        product={item}
        isRightColumn={index % 2 === 1}
        wishlisted={isWishlisted(item.id)}
        onToggleWishlist={() => void onToggleWishlist(item)}
        onPress={() => router.push(`/product/${item.id}` as never)}
        onShopPress={
          canOpenShop(item)
            ? () => {
                const routeId = getShopRouteId(item);
                if (routeId) router.push(`/shop/${routeId}` as never);
              }
            : undefined
        }
      />
    ),
    [router, isWishlisted, onToggleWishlist],
  );

  const showEmpty = !loading && !error && filtered.length === 0;

  const listHeader = (
    <>
      <View style={styles.header}>
        <Text style={styles.title}>Search</Text>
        <Text style={styles.subtitle}>Find your next favourite piece</Text>
      </View>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={20} color={COLORS.textMuted} style={styles.searchIcon} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Try: 'blue dress for a wedding'…"
          placeholderTextColor="#5b5b5b"
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8} style={styles.clearHit}>
            <Ionicons name="close-circle" size={22} color={COLORS.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {aiMode ? (
        <View style={styles.aiBanner}>
          <Ionicons name="sparkles" size={13} color={COLORS.primary} />
          <Text style={styles.aiBannerText}>AI understood your search intent</Text>
        </View>
      ) : null}
      <CategoryRail selected={selectedCategory} onSelect={setSelectedCategory} />
    </>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.filtersPane}>{listHeader}</View>

      <View style={styles.resultsPane}>
        {loading ? (
          <View style={styles.loaderBlock}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loaderLabel}>{aiMode ? 'AI is searching…' : 'Searching…'}</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="cloud-offline-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.stateTitle}>Search unavailable</Text>
            <Text style={styles.stateMsg}>{error}</Text>
            <Pressable
              onPress={() => void runSearch()}
              style={({ pressed }) => [styles.retry, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : showEmpty ? (
          <View style={styles.stateBox}>
            <Ionicons name="search-outline" size={44} color={COLORS.textMuted} />
            <Text style={styles.stateTitle}>No results</Text>
            <Text style={styles.stateMsg}>
              Nothing matched &quot;{debouncedQuery || selectedCategory}&quot;. Try another keyword or category.
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.gridContent}
            style={styles.productList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            extraData={isWishlisted}
            ListHeaderComponent={
              filtered.length > 0 ? (
                <Text style={styles.resultCount}>
                  {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
                  {selectedCategory !== 'All' ? ` · ${selectedCategory}` : ''}
                </Text>
              ) : null
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

function CategoryRail({ selected, onSelect }: { selected: Category; onSelect: (c: Category) => void }) {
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
              pressed && !active && styles.chipPressed,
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
  const imageUri = getProductImage(product);
  const shopLabel = getShopLabel(product);
  const showShopPill = shopLabel && canOpenShop(product);
  const isEditorsPick = Number(product.id) % 7 === 0;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { marginLeft: isRightColumn ? COLUMN_GAP : 0 },
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardImageWrap}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.cardImage} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Ionicons name="image-outline" size={28} color={COLORS.textOnLightMuted} />
          </View>
        )}
        <Pressable onPress={onToggleWishlist} hitSlop={8} style={styles.cardHeart}>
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  filtersPane: {
    zIndex: 10,
    elevation: 10,
    backgroundColor: COLORS.bg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  resultsPane: { flex: 1, minHeight: 0, zIndex: 1 },
  productList: { flex: 1 },
  header: { paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 4 },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 4, letterSpacing: 0.2 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: GUTTER,
    marginTop: 14,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    minHeight: 48,
  },
  searchIcon: { marginRight: 8 },
  input: { flex: 1, color: COLORS.text, fontSize: 15, paddingVertical: 10 },
  clearHit: { padding: 4 },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: GUTTER,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#1a0f30',
    borderWidth: 1,
    borderColor: '#2a1d49',
    alignSelf: 'flex-start',
  },
  aiBannerText: { color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  rail: { flexGrow: 0, marginTop: 4, marginBottom: 4 },
  railContent: { paddingHorizontal: GUTTER, paddingVertical: 10, gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'transparent',
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipPressed: { opacity: 0.7 },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#ffffff' },
  loaderBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loaderLabel: { color: COLORS.textMuted, fontSize: 14 },
  stateBox: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    gap: 8,
  },
  stateTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginTop: 6 },
  stateMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  retryText: { color: '#fff', fontWeight: '700' },
  gridContent: { paddingHorizontal: GUTTER, paddingTop: 4, paddingBottom: 32 },
  row: { marginBottom: 16 },
  resultCount: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
    letterSpacing: 0.3,
  },
  card: {
    width: CARD_WIDTH,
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
  cardImageWrap: {
    width: '100%',
    height: CARD_IMAGE_HEIGHT,
    backgroundColor: '#f4f4f5',
    position: 'relative',
  },
  cardHeart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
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
  cardImage: { width: '100%', height: '100%' },
  cardImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  cardBody: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 14, gap: 4 },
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
});
