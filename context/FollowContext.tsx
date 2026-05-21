import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

type FollowContextValue = {
  followingIds: Set<number>;
  isFollowing: (sellerId: number | string) => boolean;
  toggleFollow: (sellerId: number | string) => Promise<void>;
  loadFollowing: () => Promise<void>;
};

const FollowContext = createContext<FollowContextValue | null>(null);

function toId(id: number | string): number {
  return Number(id);
}

export function FollowProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [followingIds, setFollowingIds] = useState<Set<number>>(new Set());

  const loadFollowing = useCallback(async () => {
    if (auth.status !== 'authenticated') {
      setFollowingIds(new Set());
      return;
    }
    try {
      const ids = await api.getFollowingIds();
      setFollowingIds(new Set(ids.map(toId)));
    } catch {
      // keep previous state
    }
  }, [auth.status]);

  const isFollowing = useCallback(
    (sellerId: number | string) => followingIds.has(toId(sellerId)),
    [followingIds],
  );

  const toggleFollow = useCallback(
    async (sellerId: number | string) => {
      if (auth.status !== 'authenticated') throw new Error('Sign in required');
      const id = toId(sellerId);
      const currentlyFollowing = followingIds.has(id);

      // Optimistic update
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (currentlyFollowing) next.delete(id);
        else next.add(id);
        return next;
      });

      try {
        if (currentlyFollowing) {
          await api.unfollowShop(sellerId);
        } else {
          await api.followShop(sellerId);
        }
      } catch (err) {
        // Revert on failure
        setFollowingIds((prev) => {
          const next = new Set(prev);
          if (currentlyFollowing) next.add(id);
          else next.delete(id);
          return next;
        });
        throw err;
      }
    },
    [auth.status, followingIds],
  );

  const value = useMemo(
    () => ({ followingIds, isFollowing, toggleFollow, loadFollowing }),
    [followingIds, isFollowing, toggleFollow, loadFollowing],
  );

  return <FollowContext.Provider value={value}>{children}</FollowContext.Provider>;
}

export function useFollow(): FollowContextValue {
  const ctx = useContext(FollowContext);
  if (!ctx) throw new Error('useFollow must be used within FollowProvider');
  return ctx;
}
