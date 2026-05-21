/**
 * app/seller/[id].tsx — Seller storefront with Follow button
 */

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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

import { useFollow } from '@/context/FollowContext';
import { api, getProductImage, type Product, type Shop } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#1a1a1a',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
};

export default function SellerStorefrontScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const auth = useAuth();
  const { isFollowing, toggleFollow } = useFollow();
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [followerCount, setFollowerCount] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [id]);

  async function load(signal?: AbortSignal) {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [shopData, prods, count] = await Promise.all([
        api.getShopBySellerId(id, signal),
        api.getProductsBySeller(id, signal),
        api.getFollowerCount(id, signal),
      ]);
      setShop(shopData);
      setProducts(prods);
      setFollowerCount(count);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError(e instanceof Error ? e.message : 'Could not load shop');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleFollow() {
    if (auth.status !== 'authenticated') {
      router.push('/auth/login' as never);
      return;
    }
    setFollowBusy(true);
    try {
      await toggleFollow(id);
      const count = await api.getFollowerCount(id);
      setFollowerCount(count);
    } catch {
      Alert.alert('Error', 'Could not update follow status. Try again.');
    } finally {
      setFollowBusy(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={COLORS.textMuted} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void load()} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const following = isFollowing(id);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={products}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.shopInfo}>
              <View style={styles.shopAvatar}>
                <Ionicons name="storefront-outline" size={28} color={COLORS.primary} />
              </View>
              <View style={styles.shopText}>
                <Text style={styles.shopName}>{shop?.name ?? 'Shop'}</Text>
                {shop?.location ? (
                  <Text style={styles.shopLocation}>
                    <Ionicons name="location-outline" size={12} color={COLORS.textMuted} />
                    {' '}{shop.location}
                  </Text>
                ) : null}
                {followerCount != null ? (
                  <Text style={styles.followerCount}>
                    {followerCount} {followerCount === 1 ? 'follower' : 'followers'}
                  </Text>
                ) : null}
              </View>
            </View>
            {shop?.description ? (
              <Text style={styles.shopDesc}>{shop.description}</Text>
            ) : null}
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => void handleFollow()}
                disabled={followBusy || auth.status === 'loading'}
                style={({ pressed }) => [
                  styles.followBtn,
                  following ? styles.followBtnActive : styles.followBtnOutline,
                  (pressed || followBusy) && { opacity: 0.7 },
                ]}
              >
                {followBusy ? (
                  <ActivityIndicator size="small" color={following ? '#fff' : COLORS.primary} />
                ) : (
                  <>
                    <Ionicons
                      name={following ? 'checkmark-circle' : 'add-circle-outline'}
                      size={18}
                      color={following ? '#fff' : COLORS.primary}
                    />
                    <Text style={[styles.followBtnText, following ? styles.followBtnTextActive : styles.followBtnTextOutline]}>
                      {following ? 'Following ✓' : 'Follow Shop'}
                    </Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  const name = encodeURIComponent(shop?.name ?? 'Seller');
                  router.push(`/chat/${id}?sellerName=${name}` as never);
                }}
                style={({ pressed }) => [styles.msgBtn, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name="chatbubble-outline" size={16} color={COLORS.primary} />
                <Text style={styles.msgBtnText}>Message</Text>
              </Pressable>
            </View>
            <Text style={styles.sectionTitle}>
              {products.length} {products.length === 1 ? 'listing' : 'listings'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const uri = getProductImage(item);
          return (
            <Pressable
              style={styles.productCard}
              onPress={() => router.push(`/product/${item.id}` as never)}
            >
              {uri ? (
                <Image source={{ uri }} style={styles.productImage} />
              ) : (
                <View style={[styles.productImage, styles.productImagePh]}>
                  <Ionicons name="image-outline" size={24} color="#555" />
                </View>
              )}
              <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
              <Text style={styles.productPrice}>
                ₺{Number(item.price).toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No products listed yet.</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  errorText: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center' },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 10 },
  retryText: { color: COLORS.primary, fontWeight: '700', fontSize: 15 },

  header: { paddingHorizontal: 16, paddingBottom: 20 },
  shopInfo: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  shopAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1a1030',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  shopText: { flex: 1, gap: 4 },
  shopName: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  shopLocation: { color: COLORS.textMuted, fontSize: 13 },
  followerCount: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  shopDesc: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 16 },

  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  followBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 2,
  },
  followBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  followBtnOutline: { backgroundColor: 'transparent', borderColor: COLORS.primary },
  followBtnText: { fontSize: 15, fontWeight: '700' },
  followBtnTextActive: { color: '#ffffff' },
  followBtnTextOutline: { color: COLORS.primary },
  msgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: 'transparent',
  },
  msgBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },

  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  list: { paddingBottom: 32 },
  row: { gap: 10, paddingHorizontal: 16, marginBottom: 10 },
  productCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  productImage: { width: '100%', aspectRatio: 1, backgroundColor: '#222' },
  productImagePh: { alignItems: 'center', justifyContent: 'center' },
  productName: { color: COLORS.text, fontSize: 13, fontWeight: '600', padding: 10, paddingBottom: 4 },
  productPrice: { color: COLORS.primary, fontSize: 14, fontWeight: '800', paddingHorizontal: 10, paddingBottom: 10 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', fontSize: 14, padding: 24 },
});
