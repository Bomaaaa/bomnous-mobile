/**
 * components/ComingSoon.tsx
 * -----------------------------------------------------------------------------
 * A reusable placeholder screen.
 *
 * Why this exists:
 *   We are building the app one screen at a time. The bottom tab bar wants
 *   five working tabs from day one, but the screens behind some of those
 *   tabs aren't built yet. Instead of leaving them blank (which looks like
 *   a bug), we show a friendly "coming soon" card with the screen's name
 *   and a hint about what's coming.
 *
 *   Every unfinished tab points at this same component — so when we replace
 *   it with the real screen, the user sees no styling discontinuity. The
 *   placeholder simply disappears.
 */

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;            // big heading, e.g. "Cart"
  subtitle?: string;        // smaller explanatory line
  icon?: keyof typeof Ionicons.glyphMap; // optional thematic icon
};

export default function ComingSoon({
  title,
  subtitle,
  icon = 'sparkles-outline',
}: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        {/* Purple circle is the only place this screen uses the brand colour,
            so the placeholder still feels "Bomnous". */}
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={28} color="#ffffff" />
        </View>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0a0a0a' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#7C3AED',
    marginBottom: 6,
  },
  title: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  subtitle: {
    color: '#9a9a9a',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
