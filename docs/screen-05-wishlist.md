# Screen 5 — Wishlist

> **Living doc** — Update when `app/wishlist.tsx` or wishlist navigation changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/wishlist.tsx` | **Last verified:** 15 May 2026

**File:** `app/wishlist.tsx`  
**Route:** `/wishlist` (stack — **not** a bottom tab)  
**Opened from:** Home ♥ header, Profile → My Wishlist

---

## Purpose

Fashion shoppers **save items** while browsing and return later. Wishlist is the mobile equivalent of “favourites” on ASOS or a heart list on Depop — tied to the user account, synced via the backend.

---

## What the user sees

**Signed out:**  
- “Sign in to view your wishlist” + purple Sign In button.

**Signed in:**  
- Two-column grid (same card look as Home).  
- **Filled heart** on each card → remove from wishlist.  
- Empty: “Your wishlist is empty. Start saving pieces you love.”  
- Pull to refresh.  
- **Back** chevron when opened from stack.

---

## How it works

1. `useFocusEffect` reloads when screen is shown.  
2. `api.getWishlist()` → `GET /api/wishlist/` with JWT.  
3. Remove: `api.removeWishlistItem(id)` → `DELETE /api/wishlist/{id}` (wishlist **row** id, not product id).  
4. Tap card → product detail.

---

## API

| Action | Endpoint | Auth |
|--------|----------|------|
| List | `GET /api/wishlist/` | Yes |
| Remove | `DELETE /api/wishlist/{id}` | Yes |
| Add (from product screen) | `POST /api/wishlist/` | Yes |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Stack screen, not tab | Frees tab bar; heart on Home is industry pattern. |
| Same grid as Home | Recognisable “product browsing” muscle memory. |
| Guest state with CTA | Clear why empty — drives registration. |
| `useFocusEffect` refresh | List updates after adding from product page. |

---

## Defence demo (20 seconds)

Sign in → Home → product → wishlist → Profile → My Wishlist → remove item.

---

## Built vs planned

| Item | Status |
|------|--------|
| List / remove / guest state | **Built** |
| Move to cart from wishlist | Planned |
| Share wishlist | Planned |

---

## Related docs

- [screen-03-product-detail.md](./screen-03-product-detail.md)  
- [screen-01-home-feed.md](./screen-01-home-feed.md)
