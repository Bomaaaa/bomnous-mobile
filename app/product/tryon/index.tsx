/**
 * app/product/tryon/index.tsx — Virtual Try-On Demo
 * Shows a video demo of the AI garment overlay concept + 2026 Roadmap.
 */

import { Ionicons } from '@expo/vector-icons';
import { ResizeMode, Video } from 'expo-av';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_W } = Dimensions.get('window');

const COLORS = {
  bg: '#050508',
  primary: '#7C3AED',
  primaryDim: '#2a1d49',
  text: '#ffffff',
  textMuted: '#9a9a9a',
  border: '#1f1f1f',
  glow: 'rgba(124,58,237,0.25)',
  success: '#10B981',
};

const ROADMAP_ITEMS = [
  {
    phase: 'Phase 1',
    title: 'Photo Try-On',
    desc: 'Upload your photo → AI drapes any garment on you using Fashn.ai API',
    icon: 'camera-outline' as const,
    status: 'planned',
  },
  {
    phase: 'Phase 2',
    title: '3D Avatar Fitting',
    desc: 'Enter body measurements → generate a 3D avatar and see outfits at any angle',
    icon: 'body-outline' as const,
    status: 'planned',
  },
  {
    phase: 'Phase 3',
    title: 'Live AR Mirror',
    desc: 'Point your camera at yourself → outfits overlay in real time via ARKit / ARCore',
    icon: 'sparkles-outline' as const,
    status: 'future',
  },
  {
    phase: 'Phase 4',
    title: 'Size Intelligence',
    desc: 'AI learns your body shape across brands and recommends your exact size every time',
    icon: 'resize-outline' as const,
    status: 'future',
  },
];

function ScanLine({ anim }: { anim: Animated.Value }) {
  return (
    <Animated.View
      style={[
        scanStyles.line,
        {
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, SCREEN_W * 1.3],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const scanStyles = StyleSheet.create({
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 6,
    opacity: 0.8,
  },
});

export default function TryOnScreen() {
  const router = useRouter();
  const { id: productId } = useLocalSearchParams<{ id?: string }>();
  const scanAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const [scanning, setScanning] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'done'>('idle');
  const [videoPlaying, setVideoPlaying] = useState(false);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
      ]),
    );
    pulse.start();
    glow.start();
    return () => { pulse.stop(); glow.stop(); };
  }, [pulseAnim, glowAnim]);

  function startScan() {
    setPhase('scanning');
    setScanning(true);
    scanAnim.setValue(0);
    Animated.loop(
      Animated.timing(scanAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      { iterations: 3 },
    ).start(() => {
      setScanning(false);
      setPhase('done');
    });
  }

  const glowColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(124,58,237,0.08)', 'rgba(124,58,237,0.28)'],
  });

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Virtual Try-On',
          headerStyle: { backgroundColor: COLORS.bg },
          headerTintColor: COLORS.text,
          headerBackTitle: 'Back',
        }}
      />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.headerWrap}>
            <View style={styles.badgeRow}>
              <View style={styles.badge}>
                <Ionicons name="sparkles" size={13} color={COLORS.primary} />
                <Text style={styles.badgeText}>AI TECHNOLOGY</Text>
              </View>
            </View>
            <Text style={styles.title}>Virtual Try-On</Text>
            <Text style={styles.subtitle}>See any outfit on you before you buy</Text>
          </View>

          {/* Video Demo Section */}
          <View style={styles.videoSection}>
            <Text style={styles.sectionLabel}>CONCEPT DEMO</Text>
            <Animated.View style={[styles.videoCard, { backgroundColor: glowColor as unknown as string }]}>
              {/* Corner brackets */}
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />

              {scanning && <ScanLine anim={scanAnim} />}

              {!videoPlaying ? (
                <Animated.View style={[styles.uploadArea, { transform: [{ scale: pulseAnim }] }]}>
                  {phase === 'done' ? (
                    <>
                      <Ionicons name="checkmark-circle" size={52} color={COLORS.success} />
                      <Text style={styles.doneLabel}>Try-on ready!</Text>
                      <Text style={styles.doneHint}>Full AI integration shipping in 2026</Text>
                    </>
                  ) : phase === 'scanning' ? (
                    <>
                      <Text style={styles.scanningLabel}>ANALYSING BODY…</Text>
                      <View style={styles.scanDots}>
                        {[0, 1, 2].map((i) => (
                          <View key={i} style={[styles.dot, { opacity: (i + 1) * 0.33 }]} />
                        ))}
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={styles.playBtnWrap}>
                        <Pressable
                          onPress={() => setVideoPlaying(true)}
                          style={({ pressed }) => [styles.playBtn, pressed && { opacity: 0.8 }]}
                        >
                          <Ionicons name="play" size={28} color="#fff" />
                        </Pressable>
                      </View>
                      <Text style={styles.uploadLabel}>Watch demo video</Text>
                      <Text style={styles.uploadHint}>AI garment overlay in action</Text>
                    </>
                  )}
                </Animated.View>
              ) : (
                <View style={styles.playingState}>
                  {Platform.OS === 'web' ? (
                    <>
                      <Ionicons name="film-outline" size={44} color={COLORS.primary} />
                      <Text style={styles.playingLabel}>Demo video</Text>
                      <Text style={styles.playingHint}>Use Expo Go on a phone for full video playback.</Text>
                    </>
                  ) : (
                    <Video
                      source={require('../../../assets/videoplayback.mp4')}
                      style={styles.demoVideo}
                      useNativeControls
                      resizeMode={ResizeMode.CONTAIN}
                      shouldPlay
                      isLooping
                    />
                  )}
                  <Pressable
                    onPress={() => setVideoPlaying(false)}
                    style={({ pressed }) => [styles.stopBtn, pressed && { opacity: 0.75 }]}
                  >
                    <Ionicons name="stop-circle-outline" size={16} color={COLORS.textMuted} />
                    <Text style={styles.stopBtnText}>Stop</Text>
                  </Pressable>
                </View>
              )}
            </Animated.View>

            {/* How it works */}
            {phase === 'idle' && !videoPlaying && (
              <View style={styles.steps}>
                {[
                  { n: '1', text: 'Upload a full-body photo' },
                  { n: '2', text: 'AI maps your measurements' },
                  { n: '3', text: 'See the outfit on you instantly' },
                ].map((s) => (
                  <View key={s.n} style={styles.step}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{s.n}</Text>
                    </View>
                    <Text style={styles.stepText}>{s.text}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* CTAs */}
            <View style={styles.ctaArea}>
              {phase === 'idle' && !videoPlaying && (
                <Pressable
                  onPress={startScan}
                  style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.88 }]}
                >
                  <Ionicons name="camera-outline" size={20} color="#fff" />
                  <Text style={styles.ctaBtnText}>Try Demo Scan</Text>
                </Pressable>
              )}
              {phase === 'done' && (
                <>
                  <Pressable
                    onPress={() => { setPhase('idle'); setVideoPlaying(false); }}
                    style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.88 }]}
                  >
                    <Ionicons name="refresh" size={20} color="#fff" />
                    <Text style={styles.ctaBtnText}>Try Again</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.back()}
                    style={({ pressed }) => [styles.ctaSecondary, pressed && { opacity: 0.88 }]}
                  >
                    <Text style={styles.ctaSecondaryText}>Back to product</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>

          {/* 2026 Roadmap Section */}
          <View style={styles.roadmapSection}>
            <View style={styles.roadmapHeader}>
              <View style={styles.roadmapBadge}>
                <Ionicons name="rocket-outline" size={14} color={COLORS.primary} />
                <Text style={styles.roadmapBadgeText}>FUTURE WORK: 2026 ROADMAP</Text>
              </View>
              <Text style={styles.roadmapTitle}>What's Coming Next</Text>
              <Text style={styles.roadmapSubtitle}>
                The virtual try-on feature is being built in phases. Each phase unlocks a more immersive way to shop fashion at Bomnous.
              </Text>
            </View>

            {ROADMAP_ITEMS.map((item, idx) => (
              <View key={idx} style={[styles.roadmapCard, item.status === 'future' && styles.roadmapCardFuture]}>
                <View style={styles.roadmapCardLeft}>
                  <View style={[styles.roadmapIcon, item.status === 'future' && styles.roadmapIconFuture]}>
                    <Ionicons name={item.icon} size={20} color={item.status === 'future' ? COLORS.textMuted : COLORS.primary} />
                  </View>
                  <View style={styles.roadmapConnector} />
                </View>
                <View style={styles.roadmapCardBody}>
                  <View style={styles.roadmapMeta}>
                    <Text style={styles.roadmapPhase}>{item.phase}</Text>
                    <View style={[styles.statusPill, item.status === 'future' && styles.statusPillFuture]}>
                      <Text style={[styles.statusText, item.status === 'future' && styles.statusTextFuture]}>
                        {item.status === 'planned' ? 'Planned' : 'Future'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.roadmapItemTitle}>{item.title}</Text>
                  <Text style={styles.roadmapItemDesc}>{item.desc}</Text>
                </View>
              </View>
            ))}

            <View style={styles.techStack}>
              <Text style={styles.techLabel}>POWERED BY</Text>
              <View style={styles.techRow}>
                {['Fashn.ai', 'Replicate API', 'ARKit / ARCore', 'TensorFlow Lite'].map((t) => (
                  <View key={t} style={styles.techPill}>
                    <Text style={styles.techPillText}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {productId ? (
            <Text style={styles.productHint}>Previewing for Product #{productId}</Text>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scrollContent: { paddingBottom: 40 },

  headerWrap: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20 },
  badgeRow: { flexDirection: 'row', marginBottom: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: { color: COLORS.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 6, textAlign: 'center' },

  videoSection: { paddingHorizontal: 20 },
  sectionLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 2, marginBottom: 12 },

  videoCard: {
    height: SCREEN_W * 0.85,
    borderWidth: 1,
    borderColor: '#1a1a30',
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 20,
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: COLORS.primary,
  },
  cornerTL: { top: 10, left: 10, borderTopWidth: 2, borderLeftWidth: 2 },
  cornerTR: { top: 10, right: 10, borderTopWidth: 2, borderRightWidth: 2 },
  cornerBL: { bottom: 10, left: 10, borderBottomWidth: 2, borderLeftWidth: 2 },
  cornerBR: { bottom: 10, right: 10, borderBottomWidth: 2, borderRightWidth: 2 },

  uploadArea: { alignItems: 'center', gap: 10 },
  playBtnWrap: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
  playBtn: { alignItems: 'center', justifyContent: 'center' },
  uploadLabel: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 4 },
  uploadHint: { color: COLORS.textMuted, fontSize: 12 },

  scanningLabel: { color: COLORS.primary, fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  scanDots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },

  doneLabel: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  doneHint: { color: COLORS.textMuted, fontSize: 12 },

  playingState: { alignItems: 'center', gap: 10, width: '100%' },
  demoVideo: { width: '100%', height: SCREEN_W * 0.55, borderRadius: 12, backgroundColor: '#000' },
  playingLabel: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  playingHint: { color: '#333', fontSize: 10 },
  stopBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  stopBtnText: { color: COLORS.textMuted, fontSize: 12 },

  steps: { paddingBottom: 16, gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { color: COLORS.primary, fontSize: 12, fontWeight: '800' },
  stepText: { color: COLORS.textMuted, fontSize: 13 },

  ctaArea: { gap: 10, paddingBottom: 8 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingVertical: 16,
  },
  ctaBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ctaSecondary: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  ctaSecondaryText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },

  // Roadmap
  roadmapSection: {
    marginTop: 32,
    paddingHorizontal: 20,
  },
  roadmapHeader: { marginBottom: 20 },
  roadmapBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  roadmapBadgeText: { color: COLORS.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  roadmapTitle: { color: COLORS.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  roadmapSubtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 6, lineHeight: 19 },

  roadmapCard: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    backgroundColor: '#0e0e18',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1a1a30',
    padding: 16,
  },
  roadmapCardFuture: {
    borderColor: '#111',
    backgroundColor: '#0a0a0f',
    opacity: 0.7,
  },
  roadmapCardLeft: { alignItems: 'center', paddingTop: 2 },
  roadmapIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryDim,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roadmapIconFuture: {
    backgroundColor: '#111',
    borderColor: '#222',
  },
  roadmapConnector: { flex: 1, width: 1, backgroundColor: '#1a1a30', marginTop: 6 },
  roadmapCardBody: { flex: 1, gap: 4 },
  roadmapMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roadmapPhase: { color: COLORS.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  statusPill: {
    backgroundColor: COLORS.primaryDim,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  statusPillFuture: { backgroundColor: '#111', borderColor: '#222' },
  statusText: { color: COLORS.primary, fontSize: 9, fontWeight: '700' },
  statusTextFuture: { color: '#444' },
  roadmapItemTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  roadmapItemDesc: { color: COLORS.textMuted, fontSize: 12, lineHeight: 17 },

  techStack: { marginTop: 20, marginBottom: 8 },
  techLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 10 },
  techRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  techPill: {
    backgroundColor: '#0e0e18',
    borderWidth: 1,
    borderColor: '#1a1a30',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  techPillText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },

  productHint: { textAlign: 'center', color: '#222', fontSize: 11, marginTop: 12 },
});
