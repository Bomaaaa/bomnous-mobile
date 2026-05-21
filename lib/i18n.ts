import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

const translations = {
  en: {
    // Auth
    login: 'Log In',
    register: 'Sign Up',
    email: 'Email',
    password: 'Password',
    confirmPassword: 'Confirm Password',
    fullName: 'Full Name',
    // Navigation
    home: 'Home',
    search: 'Search',
    cart: 'Cart',
    profile: 'Profile',
    stylist: 'AI Stylist',
    wishlist: 'Wishlist',
    // Common
    loading: 'Loading...',
    error: 'Something went wrong',
    retry: 'Retry',
    save: 'Save',
    cancel: 'Cancel',
    // Onboarding
    skip: 'Skip',
    next: 'Next',
    getStarted: 'Get Started',
    // Wishlist
    wishlistEmpty: 'Your wishlist is empty',
    // Cart
    cartEmpty: 'Your cart is empty',
    subtotal: 'Subtotal',
    checkout: 'Checkout',
    checkoutComingSoon: 'Checkout coming soon!',
    // Orders
    noOrders: 'No orders yet',
    // Seller
    becomeSeller: 'Become a Seller',
    sellerUpgradeSuccess: "You're now a seller! 🎉",
    // Try-on
    tryOn: 'Try It Now',
    tryOnComingSoon: 'Virtual Try-On coming soon',
    // Language
    language: 'Language',
  },
  tr: {
    // Auth
    login: 'Giriş Yap',
    register: 'Kayıt Ol',
    email: 'E-posta',
    password: 'Şifre',
    confirmPassword: 'Şifreyi Onayla',
    fullName: 'Ad Soyad',
    // Navigation
    home: 'Ana Sayfa',
    search: 'Ara',
    cart: 'Sepet',
    profile: 'Profil',
    stylist: 'AI Stilist',
    wishlist: 'Favoriler',
    // Common
    loading: 'Yükleniyor...',
    error: 'Bir şeyler ters gitti',
    retry: 'Tekrar Dene',
    save: 'Kaydet',
    cancel: 'İptal',
    // Onboarding
    skip: 'Atla',
    next: 'İleri',
    getStarted: 'Başla',
    // Wishlist
    wishlistEmpty: 'Favoriler listeniz boş',
    // Cart
    cartEmpty: 'Sepetiniz boş',
    subtotal: 'Ara Toplam',
    checkout: 'Ödeme Yap',
    checkoutComingSoon: 'Ödeme yakında gelecek!',
    // Orders
    noOrders: 'Henüz sipariş yok',
    // Seller
    becomeSeller: 'Satıcı Ol',
    sellerUpgradeSuccess: 'Artık bir satıcısınız! 🎉',
    // Try-on
    tryOn: 'Şimdi Dene',
    tryOnComingSoon: 'Sanal deneme yakında',
    // Language
    language: 'Dil',
  },
};

export const i18n = new I18n(translations);
i18n.enableFallback = true;

export async function initI18n(): Promise<void> {
  const stored = await AsyncStorage.getItem('bomnous.language');
  i18n.locale = stored ?? Localization.getLocales()[0]?.languageCode ?? 'en';
}

export async function setLanguage(lang: 'en' | 'tr'): Promise<void> {
  i18n.locale = lang;
  await AsyncStorage.setItem('bomnous.language', lang);
}

export type SupportedLocale = 'en' | 'tr';
