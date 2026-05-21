/**
 * app/shops/index.tsx — All Shops directory (Pinterest-style)
 * Fetches GET /shops/ and renders every seller storefront as a card.
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiError, type Shop } from '@/lib/api';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#1a1a1a',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
};

const { width: SCREEN_W } = Dimensions.get('window');
const GUTTER = 16;
const COL_GAP = 12;
const CARD_W = (SCREEN_W - GUTTER * 2 - COL_GAP) / 2;

const PALETTE = ['#2a1d49', '#0f2a1a', '#1a1a2a', '#1a0f30', '#1a1f0a'];

function shopColor(id: number | string): string {
  return PALETTE[Number(id) % PALETTE.length];
}

export default function ShopsDirectoryScreen() {
  const router = useRouter();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    abortRef.current?.abort();
    const c = new AbortController();
    abortRef.current = c;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await api.getAllShops(c.signal);
      if (!c.signal.aborted) setShops(data);
    } catch (e) {
      if (c.signal.aborted) return;
      setError(e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not load shops');
    } finally {
      if (!c.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const renderItem = useCallback(
    ({ item, index }: { item: Shop; index: number }) => (
      <Pressable
        onPress={() =>
          router.push(`/shop/${item.owner_id ?? item.id}` as never)
        }
        style={({ pressed }) => [
          styles.card,
          { marginLeft: index % 2 === 1 ? COL_GAP : 0 },
          pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        ]}
      >
        <View style={[styles.cardTop, { backgroundColor: shopColor(item.id) }]}>
          <View style={styles.cardAvatar}>
            <Ionicons name="storefront" size={28} color={COLORS.primary} />
          </View>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.shopName} numberOfLines={1}>{item.name}</Text>
          {item.location ? (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={11} color={COLORS.textMuted} />
              <Text style={styles.locationText} numberOfLines={1}>{item.location}</Text>
            </View>
          ) : null}
          {item.description ? (
            <Text style={styles.shopDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}
          {item.categories && item.categories.length > 0 ? (
            <View style={styles.tagsRow}>
              {item.categories.slice(0, 2).map((cat) => (
                <View key={cat} style={styles.tag}>
                  <Text style={styles.tagText}>{cat}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.shopCta}>
            <Text style={styles.shopCtaText}>View Shop</Text>
            <Ionicons name="chevron-forward" size={12} color={COLORS.primary} />
          </View>
        </View>
      </Pressable>
    ),
    [router],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: 'All Shops', headerShown: true }} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading shops…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.textMuted} />
          <Text style={styles.errTitle}>Could not load shops</Text>
          <Text style={styles.errMsg}>{error}</Text>
          <Pressable
            onPress={() => void load()}
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.retryBtnText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={shops}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={COLORS.text}
              colors={[COLORS.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.headerLabel}>NORTH CYPRUS SELLERS</Text>
              <Text style={styles.headerTitle}>Shop from local sellers</Text>
              <Text style={styles.headerSub}>{shops.length} shops · Authentic pieces</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="storefront-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.errTitle}>No shops yet</Text>
              <Text style={styles.errMsg}>Check back soon for new sellers.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  loadingText: { color: COLORS.textMuted, fontSize: 14 },
  errTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  errMsg: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 999,
    marginTop: 8,
  },
  retryBtnText: { color: '#fff', fontWeight: '700' },
  header: {
    paddingHorizontal: GUTTER,
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerLabel: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 6,
  },
  headerTitle: { color: COLORS.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  headerSub: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  listContent: { paddingHorizontal: GUTTER, paddingBottom: 40 },
  row: { marginBottom: 14 },
  card: {
    width: CARD_W,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: {
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { padding: 12, gap: 5 },
  shopName: { color: COLORS.text, fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationText: { color: COLORS.textMuted, fontSize: 11, flex: 1 },
  shopDesc: { color: COLORS.textMuted, fontSize: 11, lineHeight: 15 },
  tagsRow: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginTop: 2 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#0f0a1a',
    borderWidth: 1,
    borderColor: '#2a1d49',
  },
  tagText: { color: COLORS.primary, fontSize: 9, fontWeight: '700', textTransform: 'capitalize' },
  shopCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  shopCtaText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
});
