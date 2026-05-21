# Screen 3 — Product Detail

> **Living doc** — Update when `app/product/[id].tsx` changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/product/[id].tsx` | **Last verified:** 15 May 2026

**File:** `app/product/[id].tsx`  
**Route:** `/product/{id}` (dynamic — id from URL)  
**Web reference:** [product.html?id=1](https://bomnousshop.vercel.app/product.html?id=1)

---

## Purpose

When a buyer taps a product anywhere (Home, Search, Wishlist), they need **full context** before adding to bag or saving: large image, price, description, shop name, and related items. This screen is the mobile conversion point.

---

## What the user sees

- Full-width **hero image** with floating **back** button.  
- Category pill, optional brand, product **name**.  
- **Price**; optional strikethrough **compare-at** price and **% off** badge.  
- **Shop name** row (storefront icon).  
- **Add to cart** (purple) + **Wishlist** (heart) side by side.  
- **Description** section.  
- Horizontal **“New products”** carousel (other items from catalogue).  
- Toast: “Added to bag” / “Saved to wishlist” (non-blocking).

---

## How it works

1. Read `id` from route (`useLocalSearchParams`).  
2. `api.getProduct(id)` → `GET /api/products/{id}`.  
3. In parallel (best effort), `api.getProducts()` for related carousel (excludes current id).  
4. **Add to cart:** `api.addToCart({ product_id })` — requires login; else prompt Sign in.  
5. **Wishlist:** `api.addToWishlist({ product_id })` — same auth rule.

---

## API

| Action | Endpoint | Auth |
|--------|----------|------|
| Load product | `GET /api/products/{id}` | No |
| Add to cart | `POST /api/cart/` | Yes |
| Add to wishlist | `POST /api/wishlist/` | Yes |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Hidden stack header | Edge-to-edge fashion photography. |
| Compare-at / discount | Matches web merchandising when backend sends `compare_at_price`. |
| Toast vs alert for cart/wishlist | Faster, less interruptive — standard in fashion apps. |
| Related products carousel | Keeps discovery going (web “New products” section). |

---

## Defence demo (45 seconds)

Home → tap product → show price/description → Add to wishlist (signed in) → Add to cart → scroll related → back.

---

## Built vs planned

| Item | Status |
|------|--------|
| Hero, price, description, cart, wishlist | **Built** |
| Related products | **Built** |
| Message seller → `/chat/[sellerId]` | **Planned** (chat screen built; wire from product when `seller_id` available) |
| Size / colour selectors | **Planned** (needs product variants API) |
| Virtual try-on CTA | **Planned** (major feature) |

---

## Related docs

- [screen-06-cart.md](./screen-06-cart.md)  
- [screen-05-wishlist.md](./screen-05-wishlist.md)  
- [screen-10-chat.md](./screen-10-chat.md)
