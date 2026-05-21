import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { api, type WishlistItem } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type WishlistContextValue = {
  wishlistIds: Set<number>;
  isWishlisted: (productId: number | string) => boolean;
  loadWishlist: () => Promise<void>;
  toggleWishlist: (productId: number | string) => Promise<void>;
  loading: boolean;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

function toProductId(id: number | string): number {
  return Number(id);
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [rowByProductId, setRowByProductId] = useState<Record<string, string | number>>({});
  const [loading, setLoading] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setWishlistIds(new Set());
      setRowByProductId({});
      return;
    }
    setLoading(true);
    try {
      const items = await api.getWishlist();
      const ids = new Set<number>();
      const rows: Record<string, string | number> = {};
      for (const item of items) {
        const pid = item.product_id ?? item.product?.id;
        if (pid == null) continue;
        const key = String(pid);
        ids.add(toProductId(pid));
        rows[key] = item.id;
      }
      setWishlistIds(ids);
      setRowByProductId(rows);
    } catch {
      // Keep previous state on failure
    } finally {
      setLoading(false);
    }
  }, [auth.status]);

  const isWishlisted = useCallback(
    (productId: number | string) => wishlistIds.has(toProductId(productId)),
    [wishlistIds],
  );

  const toggleWishlist = useCallback(
    async (productId: number | string) => {
      if (auth.status !== 'authenticated') {
        throw new Error('Sign in required');
      }
      const key = String(productId);
      const numericId = toProductId(productId);
      const existingRowId = rowByProductId[key];

      if (existingRowId != null) {
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(numericId);
          return next;
        });
        setRowByProductId((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        try {
          await api.removeWishlistItem(existingRowId);
          void loadWishlist();
        } catch {
          setWishlistIds((prev) => new Set(prev).add(numericId));
          setRowByProductId((prev) => ({ ...prev, [key]: existingRowId }));
          throw new Error('Could not remove from wishlist');
        }
      } else {
        setWishlistIds((prev) => new Set(prev).add(numericId));
        try {
          const item = await api.addToWishlist({ product_id: productId });
          setRowByProductId((prev) => ({ ...prev, [key]: item.id }));
          void loadWishlist();
        } catch {
          setWishlistIds((prev) => {
            const next = new Set(prev);
            next.delete(numericId);
            return next;
          });
          throw new Error('Could not add to wishlist');
        }
      }
    },
    [auth.status, rowByProductId, loadWishlist],
  );

  const value = useMemo(
    () => ({
      wishlistIds,
      isWishlisted,
      loadWishlist,
      toggleWishlist,
      loading,
    }),
    [wishlistIds, isWishlisted, loadWishlist, toggleWishlist, loading],
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return ctx;
}
