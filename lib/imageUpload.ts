import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { supabase, isSupabaseConfigured } from './supabase';
import { validateImageFile } from './validators';

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function pickAndUploadImage(bucket: 'avatars' | 'products'): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Photo library permission is required. Enable it in your phone settings.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: bucket === 'avatars',
    aspect: bucket === 'avatars' ? [1, 1] : undefined,
    quality: 0.85,
  });

  if (result.canceled || !result.assets.length) return null;
  const asset = result.assets[0];

  const mimeType = asset.mimeType ?? 'image/jpeg';
  const fileSize = asset.fileSize ?? 0;
  const validationError = validateImageFile({ size: fileSize, type: mimeType });
  if (validationError) throw new Error(validationError);

  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env',
    );
  }

  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const filename = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: 'base64',
  });
  const bytes = base64ToUint8Array(base64);

  const { error } = await supabase.storage.from(bucket).upload(filename, bytes, {
    contentType: mimeType,
    upsert: false,
  });

  if (error) {
    if (error.message.toLowerCase().includes('bucket')) {
      throw new Error(
        `Storage bucket "${bucket}" missing or not public. Create it in Supabase → Storage.`,
      );
    }
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filename);
  return data.publicUrl;
}
