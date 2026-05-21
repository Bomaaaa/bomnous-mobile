import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type CartContextValue = {
  cartCount: number;
  refreshCartCount: () => Promise<void>;
  incrementCartCount: () => void;
  decrementCartCount: (by?: number) => void;
  clearCartCount: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setCartCount(0);
      return;
    }
    try {
      const items = await api.getCart();
      setCartCount(items.length);
    } catch {
      // keep existing count on failure
    }
  }, [auth.status]);

  useEffect(() => {
    void refreshCartCount();
  }, [refreshCartCount]);

  const incrementCartCount = useCallback(() => setCartCount((c) => c + 1), []);
  const decrementCartCount = useCallback(
    (by = 1) => setCartCount((c) => Math.max(0, c - by)),
    [],
  );
  const clearCartCount = useCallback(() => setCartCount(0), []);

  const value = useMemo(
    () => ({
      cartCount,
      refreshCartCount,
      incrementCartCount,
      decrementCartCount,
      clearCartCount,
    }),
    [cartCount, refreshCartCount, incrementCartCount, decrementCartCount, clearCartCount],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
