/**
 * app/chat/[sellerId].tsx — Buyer ↔ seller messaging (Supabase Realtime)
 * Persists rows in public.messages (sender_id, receiver_id, content, created_at).
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/lib/auth';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  bubbleSeller: '#1a1a1a',
};

type ChatMessageRow = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
};

function normId(v: string | string[] | undefined): string {
  const x = Array.isArray(v) ? v[0] : v;
  return x == null ? '' : String(x);
}

function belongsToThread(row: ChatMessageRow, me: string, seller: string): boolean {
  const s = String(row.sender_id);
  const r = String(row.receiver_id);
  return (s === me && r === seller) || (s === seller && r === me);
}

/** PostgREST `.or()` filter fragment: numeric ids raw, UUIDs double-quoted. */
function filterId(id: string): string {
  return /^\d+$/.test(id) ? id : `"${id.replace(/"/g, '')}"`;
}

export default function SellerChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sellerId?: string; sellerName?: string }>();
  const sellerId = normId(params.sellerId);
  const sellerNameRaw = params.sellerName;
  const sellerDisplayName = useMemo(() => {
    const n = Array.isArray(sellerNameRaw) ? sellerNameRaw[0] : sellerNameRaw;
    return n ? decodeURIComponent(String(n)) : 'Seller';
  }, [sellerNameRaw]);

  const auth = useAuth();
  const meId = auth.user?.id != null ? String(auth.user.id) : '';

  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [bootError, setBootError] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessageRow>>(null);

  const canUseDb = isSupabaseConfigured && supabase && meId && sellerId && meId !== sellerId;

  const fetchThread = useCallback(async () => {
    if (!canUseDb || !supabase) return;
    setLoading(true);
    setBootError(null);
    try {
      const a = filterId(meId);
      const b = filterId(sellerId);
      const { data, error } = await supabase
        .from('messages')
        .select('id,sender_id,receiver_id,content,created_at')
        .or(`and(sender_id.eq.${a},receiver_id.eq.${b}),and(sender_id.eq.${b},receiver_id.eq.${a})`)
        .order('created_at', { ascending: true });

      if (error) throw error;
      const rows = (data ?? []).map((r) => ({
        id: String((r as { id: unknown }).id),
        sender_id: String((r as { sender_id: unknown }).sender_id),
        receiver_id: String((r as { receiver_id: unknown }).receiver_id),
        content: String((r as { content: unknown }).content ?? ''),
        created_at: String((r as { created_at: unknown }).created_at ?? ''),
      })) as ChatMessageRow[];
      setMessages(rows);
    } catch (e) {
      setBootError(e instanceof Error ? e.message : 'Could not load messages');
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [canUseDb, meId, sellerId]);

  useEffect(() => {
    if (auth.status !== 'authenticated') {
      setLoading(false);
      return;
    }
    if (!sellerId) {
      setBootError('Missing seller.');
      setLoading(false);
      return;
    }
    if (meId === sellerId) {
      setBootError('Invalid conversation.');
      setLoading(false);
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setBootError('Chat is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.');
      setLoading(false);
      return;
    }
    void fetchThread();
  }, [auth.status, sellerId, meId, fetchThread]);

  useEffect(() => {
    if (!canUseDb || !supabase) return;

    const channel = supabase
      .channel(`messages-${meId}-${sellerId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          const next: ChatMessageRow = {
            id: String(row.id ?? ''),
            sender_id: String(row.sender_id ?? ''),
            receiver_id: String(row.receiver_id ?? ''),
            content: String(row.content ?? ''),
            created_at: String(row.created_at ?? ''),
          };
          if (!belongsToThread(next, meId, sellerId)) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === next.id)) return prev;
            return [...prev, next].sort(
              (x, y) => new Date(x.created_at).getTime() - new Date(y.created_at).getTime(),
            );
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [canUseDb, meId, sellerId]);

  async function onSend() {
    const text = input.trim();
    if (!text || sending || !canUseDb || !supabase) return;
    setSending(true);
    setInput('');
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: meId,
          receiver_id: sellerId,
          content: text,
        })
        .select('id,sender_id,receiver_id,content,created_at')
        .single();

      if (error) throw error;
      if (data) {
        const row: ChatMessageRow = {
          id: String((data as { id: unknown }).id),
          sender_id: String((data as { sender_id: unknown }).sender_id),
          receiver_id: String((data as { receiver_id: unknown }).receiver_id),
          content: String((data as { content: unknown }).content ?? ''),
          created_at: String((data as { created_at: unknown }).created_at ?? ''),
        };
        setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
      }
    } catch {
      setInput(text);
      setBootError('Message could not be sent. Check your connection and Supabase policies.');
    } finally {
      setSending(false);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    }
  }

  if (auth.status === 'loading') {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Stack.Screen options={{ title: sellerDisplayName }} />
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (auth.status === 'unauthenticated') {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Stack.Screen options={{ title: sellerDisplayName }} />
        <View style={styles.blocked}>
          <Ionicons name="chatbubbles-outline" size={40} color={COLORS.textMuted} />
          <Text style={styles.blockedTitle}>Sign in to message this seller</Text>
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
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title: sellerDisplayName }} />

      {bootError ? (
        <View style={styles.banner}>
          <Ionicons name="alert-circle-outline" size={18} color="#fca5a5" />
          <Text style={styles.bannerText}>{bootError}</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={COLORS.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => {
              const mine = item.sender_id === meId;
              return (
                <View style={[styles.row, mine ? styles.rowMe : styles.rowThem]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMe : styles.bubbleThem]}>
                    <Text style={[styles.bubbleText, mine ? styles.bubbleTextMe : styles.bubbleTextThem]}>
                      {item.content}
                    </Text>
                  </View>
                </View>
              );
            }}
            ListEmptyComponent={
              !bootError ? (
                <Text style={styles.hint}>Say hello — your message appears here in real time.</Text>
              ) : null
            }
          />
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Write a message…"
            placeholderTextColor="#5b5b5b"
            value={input}
            onChangeText={setInput}
            editable={!sending && Boolean(canUseDb)}
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={onSend}
            disabled={sending || !input.trim() || !canUseDb}
            style={({ pressed }) => [
              styles.sendBtn,
              (!input.trim() || !canUseDb || sending) && { opacity: 0.45 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {sending ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={20} color="#fff" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#2a1212',
    borderBottomWidth: 1,
    borderBottomColor: '#5c2020',
  },
  bannerText: { flex: 1, color: '#fca5a5', fontSize: 13 },
  list: { paddingHorizontal: 12, paddingVertical: 16, paddingBottom: 8, flexGrow: 1 },
  row: { marginBottom: 10, flexDirection: 'row' },
  rowMe: { justifyContent: 'flex-end' },
  rowThem: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMe: { backgroundColor: COLORS.primary },
  bubbleThem: { backgroundColor: COLORS.bubbleSeller, borderWidth: 1, borderColor: COLORS.border },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  bubbleTextMe: { color: '#fff' },
  bubbleTextThem: { color: COLORS.text },
  hint: { color: COLORS.textMuted, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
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
  blocked: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 14,
  },
  blockedTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  purpleBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 36,
    paddingVertical: 14,
    borderRadius: 999,
  },
  purpleBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
