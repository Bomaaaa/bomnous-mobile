/**
 * app/_layout.tsx — Root layout
 * Wraps every screen: providers, splash init, auth hydration, i18n, follow bootstrap.
 */

import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CartProvider } from '@/context/CartContext';
import { FollowProvider } from '@/context/FollowContext';
import { I18nProvider } from '@/context/I18nContext';
import { WishlistProvider, useWishlist } from '@/context/WishlistContext';
import { setOnUnauthorized } from '@/lib/api';
import { hydrateAuth, logout, useAuth } from '@/lib/auth';
import { initI18n, i18n, type SupportedLocale } from '@/lib/i18n';
import { useFollow } from '@/context/FollowContext';

// Warn early about missing env vars (dev only)
if (__DEV__) {
  const required = [
    'EXPO_PUBLIC_API_URL',
    'EXPO_PUBLIC_GROQ_API_KEY',
    'EXPO_PUBLIC_SUPABASE_URL',
    'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  ];
  for (const key of required) {
    if (!process.env[key]) {
      // eslint-disable-next-line no-console
      console.warn(`[Bomnous] Missing env var: ${key}`);
    }
  }
}

function WishlistBootstrap() {
  const auth = useAuth();
  const { loadWishlist } = useWishlist();
  useEffect(() => {
    if (auth.status === 'authenticated') void loadWishlist();
  }, [auth.status, loadWishlist]);
  return null;
}

function FollowBootstrap() {
  const auth = useAuth();
  const { loadFollowing } = useFollow();
  useEffect(() => {
    if (auth.status === 'authenticated') void loadFollowing();
  }, [auth.status, loadFollowing]);
  return null;
}

function UnauthorizedGuard() {
  const router = useRouter();
  useEffect(() => {
    setOnUnauthorized(() => {
      void logout().then(() => router.replace('/auth/login' as never));
    });
    return () => setOnUnauthorized(null);
  }, [router]);
  return null;
}

export default function RootLayout() {
  const [i18nLocale, setI18nLocale] = useState<SupportedLocale>('en');

  useEffect(() => {
    void initI18n().then(() => {
      setI18nLocale((i18n.locale === 'tr' ? 'tr' : 'en') as SupportedLocale);
    });
    hydrateAuth();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <I18nProvider initialLocale={i18nLocale}>
        <CartProvider>
          <WishlistProvider>
            <FollowProvider>
              <WishlistBootstrap />
              <FollowBootstrap />
              <UnauthorizedGuard />
              <Stack
                initialRouteName="loading"
                screenOptions={{
                  headerStyle: { backgroundColor: '#0a0a0a' },
                  headerTintColor: '#ffffff',
                  headerTitleStyle: { fontWeight: '700' },
                  contentStyle: { backgroundColor: '#0a0a0a' },
                }}
              >
                <Stack.Screen name="loading" options={{ headerShown: false }} />
                <Stack.Screen name="onboarding" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="wishlist"
                  options={{
                    headerShown: true,
                    title: 'Wishlist',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen
                  name="product/[id]"
                  options={{
                    headerShown: true,
                    title: 'Product',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen
                  name="auth/login"
                  options={{ presentation: 'modal', headerShown: false }}
                />
                <Stack.Screen
                  name="auth/register"
                  options={{ presentation: 'modal', headerShown: false }}
                />
                <Stack.Screen
                  name="chat/[sellerId]"
                  options={{
                    headerShown: true,
                    title: 'Messages',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                  }}
                />
                <Stack.Screen name="seller/onboarding" options={{ headerShown: false }} />
                <Stack.Screen name="profile/edit" options={{ headerShown: false }} />
                <Stack.Screen
                  name="seller/dashboard"
                  options={{
                    headerShown: true,
                    title: 'Seller dashboard',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                  }}
                />
                <Stack.Screen
                  name="seller/add-product"
                  options={{
                    headerShown: true,
                    title: 'Add Product',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Dashboard',
                  }}
                />
                <Stack.Screen
                  name="seller/[id]"
                  options={{
                    headerShown: true,
                    title: 'Shop',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen
                  name="shop/[id]"
                  options={{
                    headerShown: true,
                    title: 'Shop',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen
                  name="order/[id]"
                  options={{
                    headerShown: true,
                    title: 'Order',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen
                  name="checkout"
                  options={{
                    headerShown: true,
                    title: 'Checkout',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Cart',
                  }}
                />
                <Stack.Screen
                  name="shops/index"
                  options={{
                    headerShown: true,
                    title: 'All Shops',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
                <Stack.Screen name="tryon" options={{ headerShown: false }} />
                <Stack.Screen
                  name="product/tryon/index"
                  options={{
                    headerShown: true,
                    title: 'Virtual Try-On',
                    headerStyle: { backgroundColor: '#0a0a0a' },
                    headerTintColor: '#ffffff',
                    headerBackTitle: 'Back',
                  }}
                />
              </Stack>
            </FollowProvider>
          </WishlistProvider>
        </CartProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
