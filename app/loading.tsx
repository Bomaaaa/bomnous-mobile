/**
 * app/loading.tsx — Animated launch screen
 * Shown every cold start. Hides the native splash, runs a fade+pulse animation,
 * then routes to onboarding (first launch) or the tabs (returning user).
 */

import * as SplashScreen from 'expo-splash-screen';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

SplashScreen.preventAutoHideAsync().catch(() => {});

const ONBOARDING_KEY = 'bomnous.onboarded';
const JWT_KEY = 'bomnous.jwt';

export default function LoadingScreen() {
  const router = useRouter();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Fade in 800ms, then pulse twice (1 → 1.05 → 1), total ~2000ms
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.05, duration: 200, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 200, useNativeDriver: true }),
        ]),
        { iterations: 2 },
      ),
    ]).start();

    void SplashScreen.hideAsync().catch(() => {});

    const timer = setTimeout(async () => {
      const onboarded = await AsyncStorage.getItem(ONBOARDING_KEY);
      const token = await AsyncStorage.getItem(JWT_KEY);
      if (!onboarded) {
        router.replace('/onboarding' as never);
      } else if (token) {
        router.replace('/(tabs)' as never);
      } else {
        router.replace('/auth/login' as never);
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.container}>
      <Animated.View style={{ opacity, transform: [{ scale }] }}>
        <Text style={styles.wordmark}>BOMNOUS</Text>
        <View style={styles.underline} />
        <Text style={styles.tagline}>North Cyprus Fashion</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    color: '#ffffff',
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
  },
  underline: {
    marginTop: 12,
    alignSelf: 'center',
    width: 64,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#7C3AED',
  },
  tagline: {
    marginTop: 14,
    color: '#6b6b6b',
    fontSize: 13,
    letterSpacing: 2,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
