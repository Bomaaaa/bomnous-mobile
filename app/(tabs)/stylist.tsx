import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '@/context/CartContext';
import { api, ApiError, getProductImage, type Product, type Order, type WishlistItem } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  sendStylistMessage,
  type StylistTurn,
  type StylistResponse,
  type UserStylistContext,
} from '@/lib/stylist';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  primaryDim: '#2a1d49',
  bubbleUser: '#7C3AED',
  bubbleAi: '#161616',
  bubbleAiBorder: '#282828',
  success: '#10B981',
};

function buildOpeningMessage(name?: string | null): string {
  if (name) {
    return `Hi ${name}! I'm your Bomnous AI Stylist ✨\n\nI'm here to help you find the perfect outfit — whether it's for a special occasion, a casual day out, or anything in between.\n\nTo start, tell me: **what's the occasion?**`;
  }
  return "Hello! I'm your Bomnous AI Stylist ✨\n\nI'm here to help you find the perfect outfit — whether it's for a special occasion, a casual day out, or anything in between.\n\nTo start, tell me: **what's the occasion?**";
}

const OCCASION_PROMPTS = [
  { label: '🎓  Graduation', text: 'I need an outfit for a graduation ceremony.' },
  { label: '🌹  Date Night', text: 'I need something special for a romantic dinner date.' },
  { label: '💼  Business', text: 'I need a smart, professional outfit for work.' },
  { label: '🌊  Beach Day', text: 'I want a great beach day outfit.' },
];

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  productIds?: number[];
  isScripted?: boolean;
};

function buildUserStylistContext(
  orders: Order[],
  wishlist: WishlistItem[],
): UserStylistContext {
  const recentItems = orders
    .flatMap((o) =>
      (o.items ?? []).map((item) => ({
        name: item.product?.name ?? `Item ${item.product_id}`,
        category: item.product?.category ?? null,
        price: item.price,
      })),
    )
    .slice(0, 10);

  const wishlistItems = wishlist.map((w) => ({
    name: w.product?.name ?? `Product ${w.product_id}`,
    category: w.product?.category ?? null,
  }));

  const categoryCounts: Record<string, number> = {};
  [...recentItems, ...wishlistItems].forEach((item) => {
    if (item.category) {
      categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1;
    }
  });
  const preferredCategories = Object.entries(categoryCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([cat]) => cat);

  const prices = recentItems.filter((i) => i.price > 0).map((i) => i.price);
  const priceRange =
    prices.length > 0
      ? { min: Math.min(...prices), max: Math.max(...prices) }
      : null;

  return { recentItems, wishlistItems, preferredCategories, priceRange };
}

// ---------- Product Card inside chat ----------

function StylistProductCard({
  product,
  onView,
  onAddToCart,
  onTryOn,
}: {
  product: Product;
  onView: () => void;
  onAddToCart: () => Promise<void>;
  onTryOn: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const uri = getProductImage(product);

  async function handleAdd() {
    if (adding || added) return;
    setAdding(true);
    try {
      await onAddToCart();
      setAdded(true);
      setTimeout(() => setAdded(false), 3000);
    } catch {
      // error handled by parent
    } finally {
      setAdding(false);
    }
  }

  return (
    <View style={cardStyles.card}>
      <Pressable onPress={onView} style={cardStyles.imgWrap}>
        {uri ? (
          <Image source={{ uri }} style={cardStyles.img} resizeMode="cover" />
        ) : (
          <View style={[cardStyles.img, cardStyles.imgPh]}>
            <Ionicons name="image-outline" size={20} color="#555" />
          </View>
        )}
      </Pressable>
      <View style={cardStyles.body}>
        <Text style={cardStyles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={cardStyles.price}>
          ₺{Number(product.price).toLocaleString('en-US', { maximumFractionDigits: 0 })}
        </Text>
        <View style={cardStyles.actions}>
          <Pressable
            onPress={onView}
            style={({ pressed }) => [cardStyles.btnOutline, pressed && { opacity: 0.75 }]}
          >
            <Text style={cardStyles.btnOutlineText}>View</Text>
          </Pressable>
          <Pressable
            onPress={() => void handleAdd()}
            disabled={adding}
            style={({ pressed }) => [
              cardStyles.btnFill,
              (added) && { backgroundColor: COLORS.success },
              pressed && { opacity: 0.85 },
            ]}
          >
            {adding ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={cardStyles.btnFillText}>{added ? '✓ Added' : 'Add to Bag'}</Text>
            )}
          </Pressable>
          <Pressable
            onPress={onTryOn}
            style={({ pressed }) => [cardStyles.btnTryOn, pressed && { opacity: 0.75 }]}
          >
            <Ionicons name="sparkles" size={12} color={COLORS.primary} />
            <Text style={cardStyles.btnTryOnText}>Try On</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ---------- Main Screen ----------

export default function StylistScreen() {
  const router = useRouter();
  const auth = useAuth();
  const { incrementCartCount, refreshCartCount } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [userCtx, setUserCtx] = useState<UserStylistContext | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'welcome', role: 'assistant', content: buildOpeningMessage(null) },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await api.getProducts();
        if (!cancelled) setProducts(list);
      } catch {
        // catalog optional
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (auth.status !== 'authenticated') return;
    let cancelled = false;
    void (async () => {
      try {
        const [orders, wishlist, user] = await Promise.all([
          api.getOrders(),
          api.getWishlist(),
          api.getCurrentUser().catch(() => null),
        ]);
        if (!cancelled) {
          const name = user?.username?.trim() || user?.full_name?.trim() || null;
          setUserName(name);
          // Update welcome message with the real name
          setMessages((prev) =>
            prev.map((m) =>
              m.id === 'welcome'
                ? { ...m, content: buildOpeningMessage(name) }
                : m,
            ),
          );
          const ctx = buildUserStylistContext(orders, wishlist);
          const hasData = ctx.recentItems.length > 0 || ctx.wishlistItems.length > 0;
          setUserCtx(hasData ? ctx : null);
        }
      } catch {
        // graceful — no memory if fetch fails
      }
    })();
    return () => { cancelled = true; };
  }, [auth.status]);

  const sendToStylist = useCallback(
    async (history: ChatMessage[]) => {
      const turns: StylistTurn[] = history
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const response: StylistResponse = await sendStylistMessage(
        turns,
        products,
        userCtx,
        userName,
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: response.text,
          productIds: response.productIds.length > 0 ? response.productIds : undefined,
          isScripted: response.isScripted,
        },
      ]);
    },
    [products],
  );

  async function onSend(text?: string) {
    const trimmed = (text ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setSending(true);
    setTyping(true);
    try {
      await sendToStylist(next);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : 'Something went wrong. Check your network and API key.';
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', content: msg },
      ]);
    } finally {
      setTyping(false);
      setSending(false);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    }
  }

  async function handleAddToCart(productId: number | string) {
    try {
      await api.addToCart({ product_id: productId, quantity: 1 });
      incrementCartCount();
      void refreshCartCount();
      Alert.alert('Added to Bag!', 'This piece is in your cart.');
    } catch (e) {
      Alert.alert(
        'Cart',
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Could not add to cart',
      );
      throw e;
    }
  }

  function getProductById(id: number): Product | undefined {
    return products.find((p) => Number(p.id) === id);
  }

  const showQuickPrompts = messages.length <= 1 && !sending;

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isUser = item.role === 'user';
      const hasProducts = item.productIds && item.productIds.length > 0;

      return (
        <View style={{ marginBottom: 16 }}>
          <View style={[styles.msgRow, isUser ? styles.rowUser : styles.rowAi]}>
            {!isUser && (
              <View style={styles.aiBadge}>
                <Ionicons name="sparkles" size={12} color={COLORS.primary} />
              </View>
            )}
            <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}>
              <Text
                style={[
                  styles.bubbleText,
                  isUser ? styles.bubbleTextUser : styles.bubbleTextAi,
                ]}
              >
                {item.content}
              </Text>
              {item.isScripted && (
                <Text style={styles.scriptedNote}>⚡ Showing curated picks</Text>
              )}
            </View>
          </View>

          {hasProducts && (
            <View style={styles.productsSection}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productsScroll}
              >
                {item.productIds!.map((pid) => {
                  const product = getProductById(pid);
                  if (!product) return null;
                  return (
                    <StylistProductCard
                      key={pid}
                      product={product}
                      onView={() => router.push(`/product/${pid}` as never)}
                      onAddToCart={() => handleAddToCart(pid)}
                      onTryOn={() =>
                        router.push(
                          `/product/tryon${pid != null ? `?id=${pid}` : ''}` as never,
                        )
                      }
                    />
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, router, userCtx, userName],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {/* Header */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <View style={styles.avatar}>
              <Ionicons name="sparkles" size={18} color="#fff" />
            </View>
            <View>
              <Text style={styles.title}>Lyra · AI Stylist</Text>
              <Text style={styles.subtitle}>
                {catalogLoading
                  ? 'Loading catalog…'
                  : userCtx
                  ? `${products.length} pieces · Personalised for you ✨`
                  : `${products.length} pieces · North Cyprus`}
              </Text>
            </View>
          </View>
          {catalogLoading ? <ActivityIndicator size="small" color={COLORS.primary} /> : null}
        </View>

        {/* Messages */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={renderMessage}
          ListFooterComponent={
            typing ? (
              <View style={[styles.msgRow, styles.rowAi]}>
                <View style={styles.aiBadge}>
                  <Ionicons name="sparkles" size={12} color={COLORS.primary} />
                </View>
                <View style={[styles.bubble, styles.bubbleAi, styles.typingBubble]}>
                  <ActivityIndicator size="small" color={COLORS.textMuted} />
                  <Text style={styles.typingText}>Lyra is styling…</Text>
                </View>
              </View>
            ) : null
          }
        />

        {/* Quick occasion prompts */}
        {showQuickPrompts && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.promptScroll}
            style={styles.promptRow}
          >
            {OCCASION_PROMPTS.map((p) => (
              <Pressable
                key={p.label}
                onPress={() => void onSend(p.text)}
                style={({ pressed }) => [styles.promptChip, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.promptChipText}>{p.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Input */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Tell me the occasion, vibe, or budget…"
            placeholderTextColor="#5b5b5b"
            value={input}
            onChangeText={setInput}
            editable={!sending && !catalogLoading}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={() => void onSend()}
            disabled={sending || !input.trim()}
            style={({ pressed }) => [
              styles.sendBtn,
              (sending || !input.trim()) && { opacity: 0.4 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {sending ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={19} color="#fff" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- Styles ----------

const cardStyles = StyleSheet.create({
  card: {
    width: 200,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    overflow: 'hidden',
    marginRight: 12,
  },
  imgWrap: { width: '100%', height: 140, backgroundColor: '#111' },
  img: { width: '100%', height: '100%' },
  imgPh: { alignItems: 'center', justifyContent: 'center' },
  body: { padding: 10, gap: 4 },
  name: { color: '#fff', fontSize: 13, fontWeight: '700', lineHeight: 17 },
  price: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  btnOutline: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#444',
  },
  btnOutlineText: { color: '#aaa', fontSize: 11, fontWeight: '600' },
  btnFill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  btnFillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  btnTryOn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  btnTryOnText: { color: COLORS.primary, fontSize: 11, fontWeight: '600' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  subtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },

  list: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 8 },

  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  rowUser: { justifyContent: 'flex-end' },
  rowAi: { justifyContent: 'flex-start' },

  aiBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryDim,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11 },
  bubbleUser: { backgroundColor: COLORS.bubbleUser },
  bubbleAi: {
    backgroundColor: COLORS.bubbleAi,
    borderWidth: 1,
    borderColor: COLORS.bubbleAiBorder,
  },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { color: '#fff' },
  bubbleTextAi: { color: COLORS.text },

  scriptedNote: { color: COLORS.textMuted, fontSize: 11, marginTop: 6, fontStyle: 'italic' },

  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { color: COLORS.textMuted, fontSize: 13 },

  productsSection: { marginTop: 10, marginLeft: 34 },
  productsScroll: { paddingRight: 16 },

  promptRow: { flexGrow: 0, borderTopWidth: 1, borderTopColor: COLORS.border },
  promptScroll: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  promptChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  promptChipText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
    backgroundColor: COLORS.bg,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 15,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
