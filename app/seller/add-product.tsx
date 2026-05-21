/**
 * app/seller/add-product.tsx — AI-assisted product listing screen
 */

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { showMessage } from '@/lib/alert';
import { api, ApiError } from '@/lib/api';
import { parseTryPrice } from '@/lib/parsePrice';
import { generateProductDescription, suggestPrice, getBrandVoice, type PriceRange } from '@/lib/sellerAI';
import { pickAndUploadImage } from '@/lib/imageUpload';
import { validateProductName, validatePrice, validateDescription } from '@/lib/validators';

const COLORS = {
  bg: '#0a0a0a',
  surface: '#141414',
  border: '#1f1f1f',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  primary: '#7C3AED',
  primaryDim: '#2a1d49',
  success: '#10B981',
};

const CATEGORIES = ['women', 'men', 'children', 'accessories', 'shoes', 'bags'];

export default function AddProductScreen() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('women');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [description, setDescription] = useState('');
  const [keywords, setKeywords] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);

  const [saving, setSaving] = useState(false);
  const [generatingDesc, setGeneratingDesc] = useState(false);
  const [priceSuggestion, setPriceSuggestion] = useState<PriceRange | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [brandVoice, setBrandVoice] = useState<string | null>(null);

  useEffect(() => {
    void getBrandVoice().then((v) => {
      if (v) setBrandVoice(v.tone);
    });
  }, []);

  async function handleGenerateDescription() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a product name first so Lyra can write for it.');
      return;
    }
    setGeneratingDesc(true);
    try {
      const result = await generateProductDescription(
        name.trim(),
        keywords.trim(),
        category,
        parseTryPrice(price) ?? 0,
      );
      setDescription(result);
    } catch (e) {
      Alert.alert(
        'AI unavailable',
        e instanceof Error ? e.message : 'Could not generate description. Check your Groq API key.',
      );
    } finally {
      setGeneratingDesc(false);
    }
  }

  async function handleFetchPriceSuggestion() {
    if (!name.trim() && !category) return;
    setLoadingPrice(true);
    try {
      const range = await suggestPrice(name.trim() || category, category);
      setPriceSuggestion(range);
    } catch {
      setPriceSuggestion(null);
    } finally {
      setLoadingPrice(false);
    }
  }

  async function handlePickImage() {
    if (imageUrls.length >= 4) {
      Alert.alert('Limit reached', 'You can upload up to 4 images per product.');
      return;
    }
    setUploadingImage(true);
    try {
      const url = await pickAndUploadImage('products');
      if (url) setImageUrls((prev) => [...prev, url]);
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Could not upload image.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit() {
    const errors: Record<string, string> = {};
    const nameErr = validateProductName(name);
    const priceErr = validatePrice(price);
    const descErr = description.trim() ? validateDescription(description) : null;
    if (nameErr) errors.name = nameErr;
    if (priceErr) errors.price = priceErr;
    if (descErr) errors.description = descErr;
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showMessage('Check the form', Object.values(errors).join('\n'));
      return;
    }
    setFieldErrors({});
    const nPrice = parseTryPrice(price);
    if (nPrice == null) {
      Alert.alert('Invalid price', 'Enter a valid price (e.g. 3000 or 450). You can include ₺ or TL.');
      return;
    }

    let shopId: number | null = null;
    try {
      const shop = await api.getMyShop();
      shopId = typeof shop?.id === 'number' ? shop.id : Number(shop?.id) || null;
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? e.message
          : 'Could not load your shop. Finish seller onboarding first.';
      showMessage('No shop yet', msg);
      router.replace('/seller/onboarding' as never);
      return;
    }

    if (shopId == null) {
      showMessage('No shop', 'Complete seller setup before adding products.');
      router.replace('/seller/onboarding' as never);
      return;
    }

    setSaving(true);
    try {
      const finalCategory = category.trim() || 'women';
      const userDesc = description.trim();
      const finalDescription = userDesc.length >= 20
        ? userDesc
        : `${name.trim()} — a stylish ${finalCategory} piece available at Bomnous Shops, North Cyprus.`;

      const payload: Record<string, unknown> = {
        name: name.trim(),
        price: nPrice,
        stock: 1,
        shop_id: shopId,
        category: finalCategory,
        description: finalDescription,
      };
      if (imageUrls[0]) payload.image_url = imageUrls[0];
      if (imageUrls.length > 1) payload.images = imageUrls;
      await api.createProduct(payload);
      showMessage('Published! 🎉', 'Your product is now live on Bomnous.');
      router.back();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Request failed';
      showMessage('Could not publish', msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {brandVoice ? (
            <View style={styles.voiceBadge}>
              <Ionicons name="sparkles" size={13} color={COLORS.primary} />
              <Text style={styles.voiceBadgeText}>AI remembers your brand voice: {brandVoice}</Text>
            </View>
          ) : null}

          <Field
            label="Product Name"
            value={name}
            onChangeText={(t) => { setName(t); setFieldErrors((p) => ({ ...p, name: undefined as unknown as string })); }}
            placeholder="e.g. Oversized Linen Blazer"
            error={fieldErrors.name}
          />

          <View style={styles.priceRow}>
            <View style={{ flex: 1 }}>
              <Field
                label="Price (₺ TRY)"
                value={price}
                onChangeText={(t) => {
                  setPrice(t);
                  setPriceSuggestion(null);
                  setFieldErrors((p) => ({ ...p, price: undefined as unknown as string }));
                }}
                placeholder="e.g. 450"
                keyboardType="decimal-pad"
                onBlur={handleFetchPriceSuggestion}
                error={fieldErrors.price}
              />
            </View>
            {loadingPrice && (
              <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 28 }} />
            )}
          </View>

          {priceSuggestion && (
            <Pressable
              onPress={() => setPrice(String(Math.round((priceSuggestion.min + priceSuggestion.max) / 2)))}
              style={styles.priceTip}
            >
              <Ionicons name="sparkles-outline" size={13} color={COLORS.primary} />
              <Text style={styles.priceTipText}>
                ✨ AI Suggestion: Similar items sell for ₺{priceSuggestion.min}–₺{priceSuggestion.max}
              </Text>
            </Pressable>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Category</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[styles.chip, category === cat && styles.chipActive]}
                >
                  <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Image URL (optional)</Text>
            <View style={styles.urlRow}>
              <TextInput
                style={styles.urlInput}
                value={imageUrlInput}
                onChangeText={setImageUrlInput}
                placeholder="https://images.unsplash.com/..."
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <Pressable
                onPress={() => {
                  const u = imageUrlInput.trim();
                  if (!u.startsWith('http://') && !u.startsWith('https://')) {
                    Alert.alert('Invalid URL', 'Paste a full link starting with https://');
                    return;
                  }
                  if (imageUrls.length >= 4) {
                    Alert.alert('Limit reached', 'You can add up to 4 images per product.');
                    return;
                  }
                  setImageUrls((prev) => [...prev, u]);
                  setImageUrlInput('');
                }}
                style={({ pressed }) => [styles.urlAddBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.urlAddBtnText}>Add URL</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              Product Images ({imageUrls.length}/4)
            </Text>
            <View style={styles.imageRow}>
              {imageUrls.map((uri, idx) => (
                <View key={idx} style={styles.imageTile}>
                  <Image source={{ uri }} style={styles.imageTileImg} />
                  <Pressable
                    onPress={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                    style={styles.imageRemoveBtn}
                  >
                    <Ionicons name="close-circle" size={20} color="#ef4444" />
                  </Pressable>
                </View>
              ))}
              {imageUrls.length < 4 ? (
                <Pressable
                  onPress={() => void handlePickImage()}
                  disabled={uploadingImage}
                  style={[styles.imageTile, styles.imageAddTile]}
                >
                  {uploadingImage ? (
                    <ActivityIndicator color={COLORS.primary} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={24} color={COLORS.primary} />
                      <Text style={styles.imageAddText}>Add</Text>
                    </>
                  )}
                </Pressable>
              ) : null}
            </View>
          </View>

          <Field
            label="Keywords for AI (optional)"
            value={keywords}
            onChangeText={setKeywords}
            placeholder="e.g. oversized, linen, summer, minimalist"
          />

          <View style={styles.field}>
            <View style={styles.descHeader}>
              <Text style={styles.label}>Description</Text>
              <Pressable
                onPress={() => void handleGenerateDescription()}
                disabled={generatingDesc}
                style={({ pressed }) => [
                  styles.genBtn,
                  pressed && { opacity: 0.8 },
                  generatingDesc && { opacity: 0.6 },
                ]}
              >
                {generatingDesc ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={13} color="#fff" />
                    <Text style={styles.genBtnText}>Generate ✨</Text>
                  </>
                )}
              </Pressable>
            </View>
            <TextInput
              style={[styles.input, styles.inputMulti, fieldErrors.description ? styles.inputError : null]}
              multiline
              value={description}
              onChangeText={(t) => {
                setDescription(t);
                setFieldErrors((p) => ({ ...p, description: undefined as unknown as string }));
              }}
              placeholder="Write a description or tap Generate ✨ to let AI write it"
              placeholderTextColor="#555"
            />
            {fieldErrors.description ? (
              <Text style={styles.fieldError}>{fieldErrors.description}</Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={saving}
            style={({ pressed }) => [
              styles.submitBtn,
              pressed && { opacity: 0.9 },
              saving && { opacity: 0.6 },
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>Publish Product</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  onBlur,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'decimal-pad' | 'default';
  autoCapitalize?: 'none' | 'sentences';
  onBlur?: () => void;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : null]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#555"
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
        onBlur={onBlur}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 48 },

  voiceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryDim,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  voiceBadgeText: { color: COLORS.primary, fontSize: 12, fontWeight: '600', flex: 1 },

  field: { marginBottom: 18 },
  label: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 7 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 15,
    backgroundColor: COLORS.surface,
  },
  inputMulti: { minHeight: 100, textAlignVertical: 'top' },

  priceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },

  priceTip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -10,
    marginBottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.primaryDim,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  priceTipText: { color: COLORS.primary, fontSize: 12, fontWeight: '600', flex: 1 },

  urlRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  urlInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
    backgroundColor: COLORS.surface,
  },
  urlAddBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  urlAddBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  chips: { gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },

  descHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  genBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  inputError: { borderColor: '#EF4444' },
  fieldError: { color: '#EF4444', fontSize: 12, fontWeight: '600', marginTop: 4 },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  imageTile: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#2a2a2a',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageTileImg: { width: '100%', height: '100%' },
  imageAddTile: { gap: 4 },
  imageAddText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  imageRemoveBtn: { position: 'absolute', top: 4, right: 4 },
});
