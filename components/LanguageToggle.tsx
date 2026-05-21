import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '@/context/I18nContext';
import type { SupportedLocale } from '@/lib/i18n';

const LANGS: { code: SupportedLocale; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'tr', label: 'TR' },
];

export function LanguageToggle() {
  const { locale, setLanguage } = useI18n();

  return (
    <View style={styles.row}>
      {LANGS.map(({ code, label }) => {
        const active = locale === code;
        return (
          <Pressable
            key={code}
            onPress={() => void setLanguage(code)}
            style={({ pressed }) => [
              styles.pill,
              active ? styles.pillActive : styles.pillInactive,
              pressed && !active && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.label, active ? styles.labelActive : styles.labelInactive]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  pillInactive: {
    backgroundColor: '#1a1a1a',
    borderColor: '#2a2a2a',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  labelActive: { color: '#ffffff' },
  labelInactive: { color: '#9a9a9a' },
});
