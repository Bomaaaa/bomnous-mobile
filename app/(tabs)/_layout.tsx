/**
 * app/(tabs)/_layout.tsx — Bottom tab bar
 * Profile tab label shows username when logged in; otherwise uses i18n 'profile'.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { useCart } from '@/context/CartContext';
import { useI18n } from '@/context/I18nContext';
import { API_BASE_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const JWT_STORAGE_KEY = 'bomnous.jwt';

export default function TabsLayout() {
  const auth = useAuth();
  const { cartCount } = useCart();
  const { t, locale } = useI18n();
  const [profileTabLabel, setProfileTabLabel] = useState('Profile');

  useEffect(() => {
    let cancelled = false;

    async function syncProfileTabLabel() {
      if (auth.status === 'loading') return;
      if (auth.status === 'unauthenticated') {
        if (!cancelled) setProfileTabLabel(t('profile'));
        return;
      }
      const cachedUsername = auth.user?.username?.trim();
      if (cachedUsername) {
        if (!cancelled) setProfileTabLabel(cachedUsername);
        return;
      }
      const token = await AsyncStorage.getItem(JWT_STORAGE_KEY);
      if (!token) {
        if (!cancelled) setProfileTabLabel(t('profile'));
        return;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/api/users/me`, {
          method: 'GET',
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) setProfileTabLabel(t('profile'));
          return;
        }
        const data = (await res.json()) as { username?: string };
        const name = typeof data?.username === 'string' ? data.username.trim() : '';
        if (!cancelled) setProfileTabLabel(name || t('profile'));
      } catch {
        if (!cancelled) setProfileTabLabel(t('profile'));
      }
    }

    void syncProfileTabLabel();
    return () => { cancelled = true; };
  }, [auth.status, auth.user?.username, locale]); // locale triggers re-label on language change

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#ffffff',
        tabBarInactiveTintColor: '#6b6b6b',
        tabBarShowLabel: true,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
        tabBarStyle: {
          backgroundColor: '#0a0a0a',
          borderTopColor: '#1a1a1a',
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('home'),
          tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: t('search'),
          tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="stylist"
        options={{
          title: t('stylist'),
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: t('cart'),
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: { backgroundColor: '#7C3AED', fontSize: 10 },
          tabBarIcon: ({ color, size }) => <Ionicons name="bag-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: profileTabLabel,
          tabBarLabel: profileTabLabel,
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
