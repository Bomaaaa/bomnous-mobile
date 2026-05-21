import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { i18n, setLanguage as setLang, type SupportedLocale } from '@/lib/i18n';

type I18nContextValue = {
  locale: SupportedLocale;
  t: (key: string) => string;
  setLanguage: (lang: SupportedLocale) => Promise<void>;
};

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: (key: string) => i18n.t(key),
  setLanguage: async () => {},
});

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale: SupportedLocale }) {
  const [locale, setLocale] = useState<SupportedLocale>(initialLocale);

  // Sync when the root layout resolves initI18n() and passes the correct locale
  useEffect(() => {
    setLocale(initialLocale);
  }, [initialLocale]);

  const setLanguage = useCallback(async (lang: SupportedLocale) => {
    await setLang(lang);
    setLocale(lang);
  }, []);

  // locale in dependency array intentionally to return fresh strings on language change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const t = useCallback((key: string) => i18n.t(key), [locale]);

  const value = useMemo(() => ({ locale, t, setLanguage }), [locale, t, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
