# Screen 1 — Home Feed

> **Living doc** — Update when `app/(tabs)/index.tsx` changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/(tabs)/index.tsx` | **Last verified:** 15 May 2026

**File:** `app/(tabs)/index.tsx`  
**Web reference:** Discover / home catalogue on [bomnousshop.vercel.app](https://bomnousshop.vercel.app)

---

## Purpose (for the jury)

The **first screen** after opening the app. It answers: *“What can I buy from local North Cyprus fashion shops right now?”* It pulls the live product catalogue from Railway and presents it in a **premium two-column grid** — the mobile equivalent of scrolling a fashion marketplace homepage.

---

## What the user sees

- **BOMNOUS** wordmark and tagline (“Discover · Style · Wear”).  
- **Heart icon** → Wishlist (saved items).  
- **Bag icon** → Cart tab.  
- **Category chips:** All, Women, Men, Shoes, Accessories, Sale.  
- **Product cards:** image, brand (if any), name, price in **₺** (Turkish Lira).  
- Pull down to **refresh** the catalogue.

---

## How it works (step by step)

1. Screen mounts → `api.getProducts()` → `GET /api/products/`.  
2. While loading → **skeleton grid** (grey placeholders shaped like cards).  
3. On error → message + **Try again**.  
4. On success → render `FlatList` with `numColumns={2}`.  
5. Category filter runs **on the phone** (no extra network call) using the `category` field.  
6. Tap card → navigate to `/product/{id}`.  
7. `AbortController` cancels fetch if user leaves before response returns.

---

## API

| Call | Endpoint | Auth |
|------|----------|------|
| Load catalogue | `GET /api/products/` | No |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Skeleton vs spinner only | Skeletons show *layout* coming — feels faster. |
| Fixed card width from screen math | Avoids uneven gaps on different phone sizes. |
| White cards on `#0a0a0a` | High contrast “premium boutique” look. |
| Local category filter | Instant chip switching after first load. |
| Heart not a tab | Matches web/header pattern; saves tab bar space. |

---

## Defence demo (30 seconds)

1. Open app on Home.  
2. Scroll grid, tap a category chip.  
3. Tap a product → detail opens.  
4. Tap heart → wishlist.  
5. Pull to refresh.

---

## Built vs planned

| Item | Status |
|------|--------|
| Product grid | **Built** |
| Category chips | **Built** (approximate match on `category` string) |
| Heart → wishlist | **Built** |
| Personalised “For you” feed | Planned (needs backend recommendations) |
| Shop stories / banners | Planned |

---

## Related docs

- [screen-03-product-detail.md](./screen-03-product-detail.md)  
- [screen-05-wishlist.md](./screen-05-wishlist.md)  
- [screen-00-architecture.md](./screen-00-architecture.md)
