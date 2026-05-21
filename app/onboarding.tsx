/**
 * app/onboarding.tsx — First-launch walkthrough (5 swipeable screens)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguageToggle } from '@/components/LanguageToggle';
import { useI18n } from '@/context/I18nContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ONBOARDING_KEY = 'bomnous.onboarded';

const SLIDES = [
  {
    id: '1',
    emoji: '🛍️',
    headline: 'Welcome to Bomnous',
    subtitle: 'Shop the freshest fashion in North Cyprus',
  },
  {
    id: '2',
    emoji: '✨',
    headline: 'AI Stylist',
    subtitle: 'Get outfit recommendations powered by AI — just tell it your vibe',
  },
  {
    id: '3',
    emoji: '👗',
    headline: 'See It On You',
    subtitle: 'Upload your photo and virtually try on any piece before you buy',
  },
  {
    id: '4',
    emoji: '📍',
    headline: 'Local Marketplace',
    subtitle: 'Buy and sell within North Cyprus — support local sellers',
  },
  {
    id: '5',
    emoji: '🚀',
    headline: 'Ready to explore?',
    subtitle: 'Create an account or sign in to get started',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const flatRef = useRef<FlatList>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 });
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length > 0 && viewableItems[0].index != null) {
      setActiveIndex(viewableItems[0].index);
    }
  });

  async function finish() {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    router.replace('/auth/login' as never);
  }

  function goNext() {
    if (activeIndex < SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
    } else {
      void finish();
    }
  }

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Skip button — hidden on last screen */}
      {!isLast ? (
        <Pressable
          onPress={() => void finish()}
          hitSlop={12}
          style={({ pressed }) => [styles.skipBtn, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.skipText}>{t('skip')}</Text>
        </Pressable>
      ) : (
        <View style={styles.skipBtn} />
      )}

      <FlatList
        ref={flatRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onViewableItemsChanged={onViewableItemsChanged.current}
        viewabilityConfig={viewabilityConfig.current}
        renderItem={({ item, index }) => (
          <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <Text style={styles.headline}>{item.headline}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
            {index === SLIDES.length - 1 ? (
              <View style={styles.languageSection}>
                <Text style={styles.languageLabel}>{t('language')}</Text>
                <LanguageToggle />
              </View>
            ) : null}
          </View>
        )}
      />

      {/* Dot indicators */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]}
          />
        ))}
      </View>

      {/* Next / Get Started button */}
      <View style={styles.footer}>
        <Pressable
          onPress={goNext}
          style={({ pressed }) => [styles.nextBtn, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.nextBtnText}>{isLast ? t('getStarted') : t('next')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0a0a0a' },

  skipBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  skipText: { color: '#9a9a9a', fontSize: 15, fontWeight: '600' },

  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 20,
  },
  emoji: { fontSize: 64, marginBottom: 28 },
  headline: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  subtitle: {
    color: '#aaaaaa',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 23,
    maxWidth: 300,
  },

  languageSection: {
    marginTop: 36,
    alignItems: 'center',
    gap: 12,
  },
  languageLabel: {
    color: '#6b6b6b',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 24,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { backgroundColor: '#7C3AED' },
  dotInactive: { backgroundColor: '#444444' },

  footer: { paddingHorizontal: 24, paddingBottom: 8 },
  nextBtn: {
    backgroundColor: '#7C3AED',
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
  },
  nextBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
});
