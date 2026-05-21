# Bomnous Mobile — Grad Project Context File

**Last updated: 2026-05-21 (Defense prep: follow endpoints, seller orders, retry auth, USD currency, try-on roadmap)**  
Paste this into every new Cursor chat to restore context instantly.

I keep this file updated as I ship work. Pair code changes with matching `screen-*.md` (see [SCREENS_INDEX.md](./SCREENS_INDEX.md)).

---

## Development Hurdles & Resolutions

*Recorded as talking points for the 2026 grad defense.*

---

### 1. State Synchronisation — Cart Count Across Screens

**The Problem:** The cart icon badge in the tab bar showed a stale count after adding items from the Product Detail or AI Stylist screen. Each screen had its own local cart state, so changes in one didn't propagate to the tab bar.

**How I Resolved It:** Introduced a `CartContext` (`context/CartContext.tsx`) with a single shared `cartCount` integer and three methods: `incrementCartCount()`, `refreshCartCount()`, and `clearCartCount()`. The root `_layout.tsx` wraps the entire tree with `<CartProvider>`, so every screen reads from one source of truth. The tab bar badge observes `cartCount` directly. `refreshCartCount()` hits `GET /api/cart/` and reconciles in the background without blocking the UI.

---

### 2. JWT Expiration — "Could not validate credentials" Breaking Every Screen

**The Problem:** After ~24 hours the Railway-issued JWT expired. Every authenticated API call returned HTTP 401 with FastAPI's default message `"Could not validate credentials"`. Users saw broken error states across Profile, Cart, and Checkout with no clear path to re-authenticate.

**How I Resolved It:** Implemented a global `UnauthorizedGuard` component in `app/_layout.tsx`. It calls `setOnUnauthorized()` from `lib/api.ts` once at mount. Whenever any `request()` call returns a 401, the guard fires `logout()` + `router.replace('/auth/login')` automatically, clearing `AsyncStorage` and the in-memory token cache. As a second layer, screens that display error messages now detect auth-related phrases ("validate credentials", "token", "expired") and swap the "Retry" button for a "Sign in again" button that explicitly calls `setAuthToken(null)` before navigating to login.

---

### 3. Supabase Realtime Connection — Race Condition on Cold Start

**The Problem:** The first time a buyer opened a chat thread, Supabase's realtime subscription fired before the channel was fully joined. Messages sent in the first ~500 ms were lost and never appeared in the receiver's feed.

**How I Resolved It:** Added an explicit `channel.subscribe((status) => { if (status === 'SUBSCRIBED') { ... } })` callback gate. The message send button remains disabled with a "Connecting…" label until `status === 'SUBSCRIBED'`. This eliminates the race and ensures no message is dispatched before the WebSocket handshake completes.

---

### 4. Expo Router Dynamic Params — `seller_id` vs `shop_id` Identity Mismatch

**The Problem:** The backend associates a product with both a `seller_id` (the user who owns the shop) and a `shop_id` (the shop record). The storefront route `app/shop/[id].tsx` needed a single URL param that could mean either. When navigating from a product card, passing `seller_id` worked for newly seeded products but broke for legacy products that only had `shop_id`.

**How I Resolved It:** Created `lib/shopNav.ts` with `getShopRouteId(product)` which prefers `seller_id` and falls back to `shop_id`. The shop page (`app/shop/[id].tsx`) calls `api.getShopBySellerId(id)` which tries `/shops/seller/${id}` first, then falls back to `/shops/${id}`. This double-lookup means the URL is robust regardless of which ID was used to navigate.

---

### 5. Groq Rate Limiting — AI Stylist Going Silent Under Load

**The Problem:** During a demo with multiple simultaneous requests (e.g., testing from multiple devices), Groq returned HTTP 429 (Too Many Requests). The error was surfaced raw to the user with no fallback content, making the AI Stylist appear broken.

**How I Resolved It:** In `lib/stylist.ts`, the `sendStylistMessage()` function catches a 429 specifically and returns a `buildScriptedFallback(products)` response — a curated list of top products with a friendly message explaining high demand. The UI shows a "⚡ Showing curated picks" badge on these scripted responses so the user knows it's a fallback. This keeps the feature functional under load and prevents the error from ever reaching the user as raw text.

---

## Changelog (newest first)

---

## 2026-05-21 — Critical Debugging Sessions (Defense Eve)

### Bug 1 — Publish Product Button Not Submitting

**Symptom:** Tapping "Publish Product" showed no network activity; sellers were silently redirected to onboarding.

**Root Cause (multi-part):**
1. `description.trim() || name.trim()` used the product name as a description fallback. For short product names (< 20 chars) the backend rejected the payload with a 422 validation error, which was swallowed by the `showMessage` call but not visible to the user as a field error.
2. The description `TextInput` (unlike the Name and Price fields) had no inline `fieldErrors.description` error display — so even when client-side validation fired, the user saw no visual indicator.
3. `onChangeText` for description did not clear `fieldErrors.description`, leaving stale errors after the user corrected input.

**Fix (`app/seller/add-product.tsx`):**
- Description fallback now constructs a guaranteed 60+ char string: `"${name} — a stylish ${category} piece available at Bomnous Shops, North Cyprus."` ensuring the backend's min-length constraint is always met.
- Added `{fieldErrors.description ? <Text style={styles.fieldError}>…</Text> : null}` below the description TextInput with matching red border on error.
- `onChangeText` now clears `fieldErrors.description` on every keystroke (same pattern as Name and Price).
- Replaced `image_hover_url` (backend-unknown field) with `images: imageUrls` array for multi-image support.

---

### Bug 2 — Cancel Order Button Has No Effect

**Symptom:** Tapping "Cancel" in the profile orders list showed the confirmation dialog but the order status never changed — either the API call silently failed or the list did not refresh.

**Root Cause:** `api.cancelOrder()` only tried `POST /api/orders/{id}/cancel` and `POST /orders/{id}/cancel`. Some backend configurations use `DELETE /api/orders/{id}` or `PATCH /api/orders/{id}` with `{ status: 'cancelled' }`. When the POST paths returned 404/405, the last error was thrown, but because `showMessage` on web uses `window.alert()` synchronously, it could block before the list refresh, making it appear like nothing happened.

**Fix (`lib/api.ts`):**
- Extended `cancelOrder` to try five paths in order: `POST .../cancel`, `POST /orders/.../cancel`, `DELETE /api/orders/{id}`, `PATCH /api/orders/{id}` with body `{status:'cancelled'}`, `DELETE /orders/{id}`. Continues on 404/405/422; throws any other error immediately.

**Fix (`app/(tabs)/profile.tsx`):**
- Added optimistic update: the order's status is set to `'cancelled'` in local state _before_ the API call, so the Cancel button disappears instantly. On API success, `loadOrders()` confirms server state. On failure, `loadOrders()` rolls back.

---

### Data Quality — Realistic North Cyprus Fashion Seed

**Issue:** Products missing images, mismatched titles/images, unrealistic descriptions for the North Cyprus market.

**Fix (`seed_bomnous.py` — NEW FILE):**
- 30 products across 6 categories (women, men, accessories, bags, shoes, children).
- Every product has a hand-picked Unsplash fashion photo URL (`?w=800&q=80&auto=format&fit=crop`), a title that exactly matches the photo, and a 2–3 sentence description mentioning North Cyprus locations (Nicosia, Kyrenia, Famagusta, Bellapais).
- Script: authenticates as a seed seller, upgrades to seller role, creates a shop if missing, deletes all existing seller products, then seeds all 30 items with `stock=10`.
- Run: `python3 seed_bomnous.py` (requires `pip install requests`).

---

## 2026-05-21 — Defense Prep: Full Platform Hardening

### Backend (bomnous-backend / grad Railway)
- **`app/models.py`** — Added `ShopFollow` model (`shop_follows` table, `UniqueConstraint` on `user_id + seller_id`).
- **`app/routes/shop_routes.py`** — Added `api_router` (prefix `/api/shops`) with `POST /{seller_id}/follow`, `DELETE /{seller_id}/follow`, `GET /{seller_id}/followers`. Added `GET /shops/seller/{seller_id}` to public router.
- **`app/routes/user_routes.py`** — Added `api_router` (prefix `/api/users`) with `GET /api/users/me` and `GET /api/users/me/following`.
- **`app/routes/order_routes.py`** — Added `seller_api_router` (`GET /api/seller/orders`), `api_orders_router` (`GET /api/orders/`, `POST /api/orders/checkout`, `POST /api/orders/{id}/cancel`, `POST /api/orders/{id}/notify-ready`).
- **`main.py`** — Registered all 4 new routers.

### Mobile (bomnous-mobile)
- **`lib/stylist.ts`** — Budget interview step now accepts USD ($) with TL conversion note.
- **`app/product/tryon/index.tsx`** — Full rewrite: video demo poster + animated play button + 2026 Roadmap section with 4 phases (Photo Try-On, 3D Avatar, Live AR, Size Intelligence) and tech stack pills.
- **`app/checkout.tsx`** — Retry button detects auth errors ("validate credentials", "token", etc.) → shows "Sign in again" which calls `setAuthToken(null)` + navigates to `/auth/login`.
- **`app/(tabs)/profile.tsx`** — Same auth-error detection on the profile error banner retry link.
- **`docs/PROJECT_BUILD_DIARY.md`** — Added "Development Hurdles & Resolutions" section with 5 defense talking points.

---

## 2026-05-20 — Backend Endpoints + Chat Wiring

### Backend (bomnous-grad-backend)
- **`app/models.py`** — Added `ShopFollow` model (`shop_follows` table, `user_id` + `seller_id` unique pair).
- **`app/routes/shop_routes.py`** — Added `api_router` (prefix `/api/shops`) with `POST /{seller_id}/follow`, `DELETE /{seller_id}/follow`, `GET /{seller_id}/followers`.
- **`app/routes/user_routes.py`** — Added `GET /api/users/me/following` — returns list of seller IDs the current user follows.
- **`app/routes/order_routes.py`** — Added `seller_api_router` (prefix `/api/seller`): `GET /api/seller/orders`; mirrored at `GET /api/orders/seller`. Added `POST /api/orders/{id}/notify-ready` — marks order status "ready", emails buyer via Resend (optional, skips if `RESEND_API_KEY` not set).
- **`requirements.txt`** — Added `resend` (optional email; install on Railway).
- **`main.py`** — Registered `shop_routes.api_router`, `order_routes.seller_api_router`.

### Mobile (bomnous-mobile)
- **`app/seller/[id].tsx`** — Added "Message" button next to Follow button → navigates to `/chat/${id}?sellerName=...`.

### Supabase (manual step — run in Supabase SQL editor)
```sql
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anon_insert" ON public.messages FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_select" ON public.messages FOR SELECT TO anon USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
```

---

## 2026-05-20 — Feature Sprint: Loading, Onboarding, i18n (EN/TR), Validators, Image Uploads, Follow a Shop, Seller Order Notifications

### Done
- **`app/loading.tsx`** *(NEW)* — Cold-start loading screen: fade-in + 2× pulse animation; routes to onboarding (first launch), tabs (authenticated), or login (guest).
- **`app/onboarding.tsx`** *(NEW)* — 5-screen swipeable onboarding (FlatList, pagingEnabled) with dot indicators, Skip, Next, Get Started; language selector on last screen; sets `bomnous.onboarded` in AsyncStorage on completion.
- **`lib/i18n.ts`** *(NEW)* — i18n-js singleton with EN/TR translations; `initI18n()` reads stored language on startup; `setLanguage()` updates locale + AsyncStorage.
- **`context/I18nContext.tsx`** *(NEW)* — React context wrapping `i18n`; provides `t()` and `setLanguage()` so any component re-renders on locale change.
- **`components/LanguageToggle.tsx`** *(NEW)* — EN/TR pill buttons; shown on onboarding last screen and Profile settings.
- **`lib/validators.ts`** *(NEW)* — `validateEmail`, `validatePassword`, `validateConfirmPassword`, `validateFullName`, `validateProductName`, `validatePrice`, `validateDescription`, `validateImageFile`, `validatePhoneNumber`.
- **`lib/imageUpload.ts`** *(NEW)* — `pickAndUploadImage('avatars'|'products')`: expo-image-picker → validate → upload to Supabase Storage → return public URL.
- **`context/FollowContext.tsx`** *(NEW)* — `followingIds` Set, `toggleFollow`, `loadFollowing`; optimistic updates.
- **`app/seller/[id].tsx`** *(NEW)* — Seller storefront: shop info, follower count, Follow/Following button, product grid.
- **`lib/api.ts`** — Added `followShop`, `unfollowShop`, `getFollowerCount`, `getFollowingIds`, `getSellerOrders`, `notifyOrderReady`.
- **`app/_layout.tsx`** — Added `I18nProvider`, `FollowProvider`, `FollowBootstrap`; env var warnings on missing keys; `initialRouteName="loading"`; added `loading`, `onboarding`, `seller/[id]` Stack screens.
- **`app/(tabs)/_layout.tsx`** — Tab labels wired to `i18n.t()` + locale re-renders.
- **`app/auth/login.tsx`** — Validators from `lib/validators.ts`; inline field errors on blur + submit.
- **`app/seller/add-product.tsx`** — Validators; image picker (up to 4 photos, Supabase upload) replaces URL text field.
- **`app/(tabs)/profile.tsx`** — Avatar upload (Supabase `avatars` bucket); Language section with `LanguageToggle`.
- **`app/seller/dashboard.tsx`** — Seller orders section; "Mark Ready" button → Modal time picker → `POST /api/orders/:id/notify-ready`.
- **`PROJECT_DIARY.md`** *(NEW)* — Root-level diary with build log + Future Improvements section.
- Packages installed: `expo-splash-screen`, `expo-localization`, `expo-image-picker`, `i18n-js`.

### Backend TODO (grad backend)
- `POST /api/shops/:sellerId/follow` — add follow record
- `DELETE /api/shops/:sellerId/follow` — remove follow record
- `GET /api/shops/:sellerId/followers` — returns `{ count: number }`
- `GET /api/users/me/following` — returns list of followed seller IDs
- `GET /api/seller/orders` — seller's incoming orders
- `POST /api/orders/:id/notify-ready` — email buyer with pickup window (install Resend; add `RESEND_API_KEY`, `FROM_EMAIL` to env)

---

## 2026-05-20 — Final Platform Wiring: Shop Identity, Checkout Demo, Auth Guard, AI Identity

### Done
- **`lib/api.ts`** — Added `setOnUnauthorized` global 401/403 callback; added `getAllShops()`, `getShopBySellerId()`, `cancelOrder()`, `clearCart()`; 401 responses now fire the global handler before throwing.
- **`app/_layout.tsx`** — `UnauthorizedGuard` component registers the 401 handler to auto-logout + redirect to `/auth/login`; registered `shops/index` Stack route.
- **`app/shops/index.tsx`** *(NEW)* — Pinterest-style shop directory; fetches `GET /shops/`, renders all seller storefronts in a 2-column grid with color-coded avatars, location, category tags.
- **`app/checkout.tsx`** — Payment code demo: type "2026" to unlock Confirm Purchase. Clear Bag button removes all cart items. Success screen after confirmed order.
- **`app/(tabs)/cart.tsx`** — Clear Bag button added to cart footer.
- **`app/(tabs)/profile.tsx`** — Cancel Order button on pending/processing orders; calls `api.cancelOrder()` and updates row status to cancelled inline.
- **`app/product/[id].tsx`** — Virtual Try-On button (navigates to `/product/tryon?id=X`).
- **`lib/stylist.ts`** — `isIdentityQuestion()` guard; `identityStylistReply()` returns fixed "I am the Bomnous AI Stylist…" text; `buildStylistSystemPrompt` accepts `userName`; IDENTITY_REPLY injected into system prompt rule.
- **`app/(tabs)/stylist.tsx`** — Fetches user name on mount; updates welcome message to "Hi [Name]!" when authenticated; passes `userName` to `sendStylistMessage`.
- **`app/(tabs)/search.tsx`** — Added `elevation: 10` to `filtersPane` to fix Android catalog-over-filter overlap.
- **`app/shop/[id].tsx`** — Uses `api.getShopBySellerId()` (tries `/shops/seller/${id}` before falling back to `getShopById`).
- **`app/seller/dashboard.tsx`** — Fixed `setShop(shopData)` missing call; fixed `image_url` default from broken relative path to optional field.
- **`app/seller/add-product.tsx`** — Same `image_url` fix.

### Status
- ✅ Global 401 guard — auto-logout + redirect to login
- ✅ Shop directory page (`/shops`) — all sellers, Pinterest grid
- ✅ Demo checkout with payment code "2026"
- ✅ Clear Bag on cart + checkout
- ✅ Cancel Order on profile
- ✅ Virtual Try-On button on product detail
- ✅ AI Stylist identity ("I am the Bomnous AI Stylist…")
- ✅ AI Stylist user name greeting ("Hi [Name]!")
- ✅ Search filter overlap fix
- ✅ Shop page uses robust seller → shop lookup
- ✅ Seller dashboard shop state fix

---

## 2026-05-19 — Unified Logic: AI Memory Layer + Seller AI Assistant

### Done
- **`lib/stylist.ts`** — Added `UserStylistContext` type; `buildUserContextSection()` injects purchase history, wishlist, preferred categories, and price range into Lyra's Groq system prompt. `buildStylistSystemPrompt()` and `sendStylistMessage()` both accept optional `userCtx` param (backwards-compatible).
- **`app/(tabs)/stylist.tsx`** — Fetches `api.getOrders()` + `api.getWishlist()` on mount (when authenticated). `buildUserStylistContext()` derives preferred categories + price range from order/wishlist history. Passes `userCtx` to `sendStylistMessage()`. Header shows "Personalised for you ✨" when context is available.
- **`lib/sellerAI.ts`** *(NEW)* — Groq utility for sellers: `generateProductDescription()` writes copy from name/keywords/category using stored brand voice; `suggestPrice()` returns AI min–max TRY range; `inferAndSaveBrandVoice()` auto-learns seller's tone after each listing; brand voice persisted to AsyncStorage under `bomnous.seller.brand_voice`.
- **`app/seller/add-product.tsx`** *(NEW)* — Dedicated add-product screen: category chip picker (6 options), "Generate ✨" button calls `generateProductDescription`, price suggestion tip appears on price-field blur via `suggestPrice`, brand voice badge shows remembered tone, submits via `api.createProduct`.
- **`app/seller/dashboard.tsx`** — One-time dismissable "Seller tips" card (AsyncStorage `bomnous.seller.tip_dismissed`); new "Add Product with AI ✨" button routes to `seller/add-product`; form relabelled as "Quick add (no AI)".
- **`app/_layout.tsx`** — Registered `seller/add-product` Stack route with "Dashboard" back title.

### Status
- ✅ AI Stylist memory (purchase history + wishlist injected into Lyra prompt) — DONE
- ✅ Seller AI description generator — DONE
- ✅ Seller AI price suggestion — DONE
- ✅ Seller brand voice memory (AsyncStorage) — DONE
- ✅ Dashboard setup tip card (dismissable) — DONE
- ✅ Dedicated add-product screen — DONE
- ✅ All navigation headers (Wishlist, Product, Cart, Seller dashboard, Add Product) — DONE
- ⏳ Supabase chat — IN PROGRESS (env vars needed)
- ❌ Virtual try-on (Fashn.ai / Replicate) — NOT STARTED
- ❌ Avatar fitting — NOT STARTED

### Next
1. Test AI memory: sign in → add items to wishlist/cart → open Stylist → verify Lyra references history
2. Test seller AI: sign in as seller → dashboard → "Add Product ✨" → Generate Description + price suggestion
3. Wire Supabase chat (`messages` table + Realtime listener)
4. Virtual try-on API integration
5. Defence E2E test pass

---

✅ May 2026 — Buyer Logic & Order Flow sprint: dedicated `app/checkout.tsx` (order summary + Confirm Purchase), Cart now routes to checkout instead of inline Alert, `app/shop/[id].tsx` Pinterest-style seller shop page, “Sold by [Shop]” pill badge on all product cards (Home + Search) navigates to shop, Category + Editor's Pick labels on cards, Search filter fix (no-query category fetch uses `getProducts()` + client filter), `api.getShopById()` + `api.getProductsBySeller()` added, new Stack routes (`shop/[id]`, `checkout`) registered in `_layout.tsx`.  
⏳ Next — Supabase chat; real try-on API (Fashn.ai/Replicate); avatar fitting; defence E2E test pass.

✅ May 2026 — Regression fix: grad backend `/api/cart/`, `/api/wishlist/`, `/api/cart/checkout`, `/api/users/me`; mobile “Added to Bag!” feedback, wishlist sync on focus, search filter layout, try-on ScrollView, Lyra guardrails + try-on routing.  
⏳ Next — Deploy `bomnous-grad-backend` to Railway (new tables auto-create on startup); Supabase chat; real try-on API.

✅ May 2026 — Buyer sprint: Groq AI Stylist (Lyra + product cards), cart checkout flow, `CartContext` badge, smart search, try-on scanning UI, grad backend + seller upgrade.  
⏳ Next — Supabase chat env + `messages` table; real try-on API (Fashn.ai/Replicate); defence E2E test pass.

✅ May 2026 — I wired `WishlistContext`, hearts on Home/Search/Product, grad API in `.env`, and fixed root layout provider JSX.  
⏳ Next — Full demo script rehearsal for grad defence.

---

## How to test what’s built (demo checklist)

**1. Start the app**

```bash
cd ~/bomnous-mobile
# Replace with your PC’s LAN IP when using a physical phone
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.88.214 npx expo start -c
```

In the Metro log, confirm: `[Bomnous] API custom: https://bomnous-grad-backend-production.up.railway.app` (or `production` if `EXPO_PUBLIC_API_URL` is unset).

**2. Env you need**

| Feature | `.env` keys |
|---------|-------------|
| Grad backend (products, cart, wishlist, upgrade) | `EXPO_PUBLIC_API_URL=https://bomnous-grad-backend-production.up.railway.app` |
| AI Stylist + smart search | `EXPO_PUBLIC_GROQ_API_KEY=...` |
| Buyer–seller chat | `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` |

Restart Expo after any `.env` change.

**3. Quick manual test path (signed in as buyer)**

| Step | What to do | Pass if… |
|------|------------|----------|
| Home | Open app → Home tab | Products load; category chips work; ♥ toggles red on cards |
| Wishlist | Tap ♥ header or Profile → Wishlist | Saved items show; remove heart drops item |
| Search | Search tab → type 3+ words | Results load; optional “AI understood” banner if Groq works |
| Product | Tap any product | Add to cart updates cart badge; ♥ works; “Chat with seller” if `seller_id` |
| Cart | Cart tab | Add to bag toast; lines refresh on tab focus; Checkout → success → orders on Profile |
| Stylist | Stylist tab → quick prompt or chat | Groq reply; product cards with View / Add to Bag / Try On |
| Try-on | Home teaser or Stylist “Try On” | Scanning UI runs (stub — no real overlay yet) |
| Profile | Profile tab | Orders section (empty OK); **Become a Seller** → role updates on grad backend |
| Chat | Product → Chat with seller | Works only with Supabase configured + `messages` table |

**4. Grad-only API test (terminal)**

```bash
# After login, copy JWT from app storage or login response
curl -s -X PUT "https://bomnous-grad-backend-production.up.railway.app/auth/upgrade-to-seller" \
  -H "Authorization: Bearer YOUR_JWT"
```

Expected: `{"message":"Upgraded to seller successfully","role":"seller"}`

**5. Two-backend switch**

- Grad: set `EXPO_PUBLIC_API_URL` (current `.env`)  
- Internship demo catalog: comment out that line → restart Expo → uses production internship API

---

## Sprint log — 2026-05-19 · Buyer Functionality Sprint

**Files changed:**

| File | What changed |
|------|-------------|
| `context/CartContext.tsx` | NEW — global cart count state. CartProvider wraps root; `incrementCartCount`, `decrementCartCount`, `clearCartCount`, `refreshCartCount` hooks. |
| `context/WishlistContext.tsx` | Shared wishlist IDs + optimistic `toggleWishlist`; loaded on login via `WishlistBootstrap` in root layout. |
| `app/_layout.tsx` | `<CartProvider>` + `<WishlistProvider>` wrap `<Stack>` (fixed JSX nesting May 2026). |
| `app/(tabs)/_layout.tsx` | Cart tab now shows purple badge with item count (via `useCart`). |
| `app/(tabs)/cart.tsx` | Fixed stale-closure bug in `onRemove` (added `items` snapshot). Real `api.checkout()` POST → success screen with "View orders" CTA. Cart lines are now tappable to navigate to product detail. |
| `app/product/[id].tsx` | `onAddToCart` now calls `incrementCartCount()` so the badge updates immediately without a full re-fetch. |
| `lib/api.ts` | Added `api.checkout()` — tries `POST /api/cart/checkout` then `POST /api/orders/` as fallback. |
| `lib/stylist.ts` | Major upgrade: new "Lyra" persona system prompt with 3-step interview protocol (occasion → budget → style). `sendStylistMessage` returns `StylistResponse { text, productIds, isScripted }`. `parseProductIds` extracts `[PRODUCT:id]` tags. 429 served as scripted fallback with trending picks. Added `interpretSearchQuery` (Groq llama-3.1-8b-instant) for AI smart search. |
| `app/(tabs)/stylist.tsx` | Complete rebuild. Interview flow, product cards with View / Add to Bag / Try On actions. Occasion quick-prompts. 429 fallback note. Products scroll horizontally after AI recommendation. |
| `app/(tabs)/search.tsx` | Categories: All / Women / Men / Children / Trending / Just Dropped / Sale. AI smart search intent parsing (>=3 word queries go through Groq). "AI understood your search" banner. Just Dropped sorts by `created_at` desc. |
| `app/(tabs)/index.tsx` | Categories updated to match search (Children + Trending + Just Dropped). Just Dropped sorted by `created_at`. |
| `app/product/tryon/index.tsx` | Futuristic scanning UI with animated scan-line, corner bracket reticle, pulse animation, 3-step instruction list, and scanning state machine (idle → scanning → done). |

**AI Stylist — how the [PRODUCT:id] system works:**
- Groq returns text with embedded tags like `[PRODUCT:42]`
- `parseProductIds` extracts IDs; `stripProductTags` cleans the display text
- Stylist screen matches IDs against the loaded catalog and renders inline `StylistProductCard` components
- Each card has View (→ product detail), Add to Bag (calls api.addToCart + increments badge), Try On (→ tryon screen)

---

## What I'm building

Bomnous Mobile is my React Native graduation project at **Near East University, 2026** — a fashion e-commerce marketplace for **North Cyprus** that connects local fashion sellers with buyers through smart product discovery and AI-powered features.

The novelty I'm defending is combining four things in one app that, to my knowledge, no one in North Cyprus has shipped together before:

- **AI Stylist** — Groq-powered chat (“Lyra”) where buyers describe an occasion or style and get suggestions tied to **real products** via `[PRODUCT:id]` tags
- **Virtual try-on** — buyer uploads a photo and AI overlays the garment so they can preview before buying
- **Avatar fitting** — buyer builds a 3D avatar with body measurements once and tries on items without re-uploading every time
- **Local marketplace** — buyers shop from real North Cyprus fashion sellers, not only big overseas brands like Zara or ASOS

The web version was built during my internship and is already live:

- Frontend: [bomnousshop.vercel.app](https://bomnousshop.vercel.app)
- Backend: `https://bomnous-shops-ecommerce-backend-production.up.railway.app`

The **mobile app is my grad project** — and it's **full stack**: the backend fork and new endpoints count toward what I deliver.

---

## Tech stack — Mobile

| Layer | Choice |
|--------|--------|
| Framework | React Native + **Expo SDK 54** |
| Navigation | **Expo Router** (file-based routing) |
| Language | TypeScript |
| Auth | AsyncStorage — JWT key `bomnous.jwt` |
| API client | `lib/api.ts` (environment-based base URL) |
| Chat | Supabase Realtime — `lib/supabase.ts` |
| AI Stylist | Groq (`llama-3.3-70b-versatile`) via `lib/stylist.ts` + `EXPO_PUBLIC_GROQ_API_KEY` |
| Wishlist state | `context/WishlistContext.tsx` |
| Cart badge | `context/CartContext.tsx` |

---

## Design system

| Token | Value |
|--------|--------|
| Background | `#0a0a0a` (dark) |
| Primary accent | `#7C3AED` (deep purple) |
| Card background | `#1a1a1a` |
| Aesthetic | Premium fashion — ASOS meets Depop |
| Header | BOMNOUS wordmark centered |

---

## Backend situation

During the internship, frontend and backend lived in one repo. For grad I need a **separate backend** so I can add features without breaking the live internship Railway deployment.

**My plan:**

1. Download the backend folder from the internship GitHub repo as a ZIP  
2. Push it to a new repo: `bomnous-grad-backend`  
3. Deploy to a **new** Railway project (not the internship one)  
4. Point the mobile app at the new URL via `.env`

**Environment switching (already in `lib/api.ts`):**

- Leave `EXPO_PUBLIC_API_URL` empty → internship production backend  
- Set `EXPO_PUBLIC_API_URL` in `.env` → my grad backend  
- Restart after every `.env` change: `npx expo start -c`

**Grad backend (deployed):** `https://bomnous-grad-backend-production.up.railway.app`

**Done on grad backend:**

- `PUT /auth/upgrade-to-seller` — buyer → seller on same account  
- Fresh Postgres (copied from internship via `pg_dump`)  

**Rules I follow:**

- Never touch the internship Railway backend from mobile or experiments  
- All new endpoints go in the **grad** backend only  
- Never hardcode API URLs — always `EXPO_PUBLIC_API_URL` / `lib/api.ts`  

---

## Existing API (internship Railway — read-only for me)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/products/` | All products |
| GET | `/api/products/{id}` | Single product |
| GET | `/api/products/search?q=` | Search |
| POST | `/auth/register` | `username`, `email`, `password`, `role: "buyer"` \| `"seller"` |
| POST | `/auth/login` | Returns JWT `access_token` |
| GET | `/api/cart/` | Cart (JWT) |
| POST | `/api/cart/` | Add to cart (JWT) |
| DELETE | `/api/cart/{id}` | Remove item (JWT) |
| GET | `/api/wishlist/` | Wishlist (JWT) |
| POST | `/api/wishlist/` | Add (JWT) |
| DELETE | `/api/wishlist/{id}` | Remove (JWT) |
| GET | `/api/users/me` | Current user (JWT) |
| PUT | `/auth/upgrade-to-seller` | Buyer → seller (grad backend only) |

**Auth:** JWT in AsyncStorage (`bomnous.jwt`). Protected requests: `Authorization: Bearer <token>`.

OpenAPI constraints I documented: role only at register; one shop per seller (`GET /shops/my`); seller products need `shop_id` on create.

---

## App file structure

```
app/
  (tabs)/
    _layout.tsx           ← 5 tabs: Home, Search, Stylist, Cart, Profile
    index.tsx             ← Home feed
    search.tsx            ← Search + filters
    stylist.tsx           ← AI Stylist (Groq + catalog + product cards)
    cart.tsx              ← Cart
    profile.tsx           ← Profile
  product/[id].tsx        ← Product detail
  auth/
    login.tsx
    register.tsx
  profile/edit.tsx        ← Edit profile
  wishlist.tsx            ← Wishlist (stack, not a tab)
  chat/[sellerId].tsx     ← Buyer–seller chat
  seller/
    onboarding.tsx        ← Seller shop setup
    dashboard.tsx         ← Seller product CRUD
lib/
  api.ts                  ← All API calls + env switching
  auth.ts                 ← JWT hydrate / login / logout
  marketplace.ts          ← NC cities, shop categories
  supabase.ts             ← Chat client (optional)
  stylist.ts              ← Groq stylist + smart search helpers
context/
  WishlistContext.tsx     ← Shared hearts
  CartContext.tsx         ← Cart tab badge count
```

Registered stack routes in `app/_layout.tsx`.

---

## Screens status

*Verified against my repo: **2026-05-19***

| Screen | Status | My note |
|--------|--------|---------|
| Home feed | ✅ | Hero, trending row, categories, 2-col grid, try-on teaser |
| Auth (login / register) | ✅ | JWT flow; buyer/seller register |
| Product detail | ✅ | Cart, wishlist ♥, chat with seller, add to bag |
| Search | ✅ | Debounced search + categories + AI intent (Groq) |
| Cart | ✅ | Lines, subtotal, remove, checkout via `api.checkout()` |
| Profile | ✅ | Orders list, Become a Seller → grad API |
| Profile edit | ✅ | `PUT /users/profile` |
| AI Stylist | ✅ | Groq Lyra interview + inline product cards — needs `EXPO_PUBLIC_GROQ_API_KEY` |
| Env API switching | ✅ | `.env` → grad vs internship |
| Wishlist | ✅ | Stack screen + `WishlistContext` hearts everywhere |
| Buyer–seller chat | ✅ | Built — needs Supabase env + `messages` table |
| Seller onboarding + dashboard | ✅ | Shop wizard + product CRUD |
| Message seller from product | ✅ | Routes to `/chat/[sellerId]` |
| Virtual try-on | ⏳ | Stub UI at `product/tryon` — no real AI overlay yet |
| Avatar fitting | ⏳ | Thesis roadmap |
| Full UI redesign | ⏳ | Bento home still planned |

---

## User journey — Virtual try-on (planned)

Try-on lives on **product detail** as a **Try this on** button. Two modes:

1. **Photo try-on** — user uploads a selfie; AI overlays the garment  
2. **Avatar fitting** — user builds a 3D avatar with measurements once; tries on anything  

Planned route: `app/product/tryon/[id].tsx`  
Third-party options I'm evaluating: Fashn.ai, Replicate IDM-VTON  

---

## What's remaining (my priority order)

1. ~~Clone backend → `bomnous-grad-backend` → new Railway → `.env`~~ — done  
2. ~~Grad backend: buyer → seller endpoint + Profile **Become a Seller**~~ — done  
3. Wire **Message seller** on product detail → `/chat/[sellerId]`  
4. ~~Orders screen + checkout~~ — `api.checkout()` wired; order success screen done  
5. ~~Virtual try-on stub screen~~ — futuristic UI done; integrate Fashn.ai/Replicate  
6. Full Home screen Bento-box redesign pass  
7. Buyer–seller chat polish (Supabase Realtime)  
8. Avatar fitting  
9. End-to-end testing for defence demo  

---

## Grad deliverables

| Deliverable | Status |
|-------------|--------|
| User validation survey (Google Forms, buyer/seller branches) | ✅ Done |
| Project report | ⏳ |
| Presentation slides | ⏳ |
| Demo video | ⏳ |
| Survey analysis | ⏳ |
| Real seller inventory (local NC Instagram sellers) | ⏳ |

---

## Environment variables

Copy `.env.example` → `.env`. Restart: `npx expo start -c`.

| Variable | Used for |
|----------|-----------|
| `EXPO_PUBLIC_API_URL` | Grad/staging API (unset = internship production) |
| `EXPO_PUBLIC_GROQ_API_KEY` | AI Stylist + smart search |
| `EXPO_PUBLIC_CLAUDE_API_KEY` | Legacy (stylist uses Groq now) |
| `EXPO_PUBLIC_SUPABASE_URL` | Chat |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chat |

---

## To run the project

```bash
cd ~/bomnous-mobile
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.88.214 npx expo start -c
# Press w for web, scan QR for phone
```

*(Update `REACT_NATIVE_PACKAGER_HOSTNAME` to your machine's LAN IP when testing on a physical device.)*

---

## How I keep docs in sync

| When I… | I update… |
|---------|-------------|
| Ship a screen or feature | This diary (changelog) + matching `screen-NN-*.md` |
| Add an API call | `screen-00-architecture.md` + relevant screen doc |
| Change navigation | `screen-00-architecture.md`, `SCREENS_INDEX.md` |
| Prep for defence | **Last verified** on touched screen docs |

**Changelog format** (newest first):

```
✅ May 2026 — What I finished and why it matters for defence
⏳ Next — What I plan next and how it fits the thesis
```

---

## Detailed build log

---

## 2026-05-19 — Buyer Logic & Order Flow Sprint

### Done
- **`app/checkout.tsx`** NEW — Dedicated checkout screen: fetches cart, shows item summary cards + subtotal/shipping/total, "Confirm Purchase" button calls `api.createOrder()`, full success state with "View Orders" + "Keep Shopping" CTAs. No more inline Alert checkout.
- **`app/(tabs)/cart.tsx`** — "Place Order" now navigates to `/checkout` (no more inline `createOrder` + Alert). Removed dead `orderSuccess` render branch and `clearCartCount` from cart (now lives in checkout). Removed `ScrollView` import now unused.
- **`app/shop/[id].tsx`** NEW — Pinterest-style seller shop page. Shows shop avatar, name, description, location, product count badge, and a 2-column product grid. "Editor's Pick" badge on every 7th product (by ID). Navigated to by tapping the "Sold by" pill on any product card.
- **`app/(tabs)/index.tsx`** (ProductCard) — Added pill-shaped "Sold by [Shop Name]" badge (purple, storefront icon) that navigates to `/shop/{seller_id}`. Added `cardCategory` label (product.category, uppercase). Added `editorsBadge` ("Editor's Pick") positioned absolute over product image on qualifying items. Added `position: 'relative'` to `cardImgWrap` for absolute badge positioning. Removed old `cardShop` plain text.
- **`app/(tabs)/search.tsx`** (ProductCard + filter logic) — Same "Sold by" pill, Category label, and Editor's Pick badge as Home. Filter fix: when no text query, now calls `api.getProducts()` + client-side `matchesCategory` instead of `api.searchProducts('')` which returned nothing for category-only queries (backend requires `q`). `onShopPress` wired to `/shop/{seller_id}`.
- **`lib/api.ts`** — Added `api.getShopById(id)` (tries `/shops/{id}` then `/api/shops/{id}`, returns null on 404/401/403) and `api.getProductsBySeller(sellerId)` (fetches all products, filters by `seller_id` client-side).
- **`app/_layout.tsx`** — Registered `shop/[id]` (title: "Shop", back: "Back") and `checkout` (title: "Checkout", back: "Cart") Stack routes.

### Status after sprint
- ✅ Checkout flow — dedicated screen, order summary, confirm purchase, order history on Profile
- ✅ Seller discovery — "Sold by" pill on all cards, `app/shop/[id].tsx` grid
- ✅ Search filter fix — category-only filter now returns results
- ✅ AI Stylist guardrails — already implemented (Lyra persona, off-topic reply, 2026 tone)
- ✅ Navigation — all screens have headers; cart navigates to checkout; back buttons work
- ⏳ Virtual try-on — stub only; no Fashn.ai/Replicate integration yet
- ⏳ Buyer–seller chat — needs Supabase env
- ⏳ Avatar fitting — thesis roadmap

---

## 2026-05-19 — UI redesign pass + grad backend wired + CLAUDE.md

### Done
- **Grad backend deployed** to new Railway project with fresh PostgreSQL DB (copied from internship via `pg_dump`); `DATABASE_URL` and all env vars configured
- **`PUT /auth/upgrade-to-seller`** endpoint added to `bomnous-grad-backend/app/routes/auth_routes.py`
- **`CLAUDE.md`** created at project root with full stack context, commands, backend endpoints, design tokens, file structure, build status, and project rules
- **`app/(tabs)/index.tsx`** — full rewrite: dark hero banner with brand tagline + AI Stylist CTA, "Trending this week" horizontal scroll, category chips inside scrollable header, card border-radius 16 → 22 px, shop name shown on cards
- **`app/(tabs)/stylist.tsx`** — full rewrite: 4 quick-start prompt chips (Graduation / Romantic date / Smart casual / Beach day), AI avatar badge on assistant bubbles, branded header with catalog count
- **`app/(tabs)/search.tsx`** — search bar pill-shaped (border-radius 999), cards 22 px radius, result count label, shop name fallback on cards
- **`app/(tabs)/cart.tsx`** — cart line card border-radius 16 → 20 px, tighter padding
- **`app/(tabs)/profile.tsx`** — "Become a Seller" now calls `PUT /auth/upgrade-to-seller` with confirmation alert + reloads profile; no longer routes to register screen
- **`app/product/[id].tsx`** — "Chat with seller" outlined pill button (renders only when `seller_id` present, routes to `/chat/[sellerId]`); size/color attribute chips
- **`app/auth/login.tsx`** + **`app/auth/register.tsx`** — primary CTA buttons fully rounded (border-radius 999, matches web)
- **`lib/api.ts`** — added `api.upgradeToSeller()` (`PUT /auth/upgrade-to-seller`, JWT required)
- **`app/wishlist.tsx`** — verified complete (was already fully implemented); status updated in CLAUDE.md

### Status
- ✅ Home feed — hero banner, trending row, category chips, 2-col grid
- ✅ Auth (login / register) — JWT flow, buyer/seller role, celebration
- ✅ Product detail — image, cart/wishlist, chat with seller, size/color chips
- ✅ Search — debounced, category filters, result count
- ✅ Cart — items, total, remove; checkout stub
- ✅ Profile — user info, seller tools, upgrade-to-seller endpoint wired
- ✅ AI Stylist — Groq + RAG + product cards + quick prompts
- ✅ Wishlist — stack screen, 2-col grid, remove, auth gate
- ✅ Grad backend — deployed to Railway, new DB, upgrade-to-seller endpoint
- ⏳ Buyer–seller chat — `app/chat/[sellerId].tsx` Supabase Realtime (in progress)
- ⏳ Seller dashboard — `app/seller/dashboard.tsx` product CRUD (in progress)
- ⏳ Virtual try-on — `app/product/tryon/index.tsx` scanning UI stub (no Fashn.ai yet)
- ❌ Avatar fitting (not started)

### Next
1. Buyer–seller chat screen — Supabase Realtime messages in `app/chat/[sellerId].tsx`
2. Seller dashboard — add/edit/delete products in `app/seller/dashboard.tsx`
3. Wire buyer → seller role in profile with seller onboarding redirect
4. Virtual try-on screen — `app/product/tryon/[id].tsx` (Fashn.ai or Replicate)

---

### 15 May 2026 — Grad backend env setup

- `EXPO_PUBLIC_API_URL` in `.env` → `lib/api.ts` uses my staging API; default stays internship production.  
- Added `.env.example`, `.env` in `.gitignore`, dev log for active API URL.

### 15 May 2026 — Documentation sync

- Refreshed screen docs `00`–`10` and defence index.  
- This file became my single paste-in context for Cursor.

### Earlier build phases (summary)

- Foundation: Expo Router, `api.ts`, `auth.ts`, `hydrateAuth()`.  
- Buyer core: home, product detail, search, cart, auth modals.  
- Auth & profile: buyer/seller register, profile edit.  
- Wishlist off tab bar → stack route.  
- AI Stylist tab.  
- Seller onboarding + dashboard + marketplace helpers.  
- Supabase chat screen.

---

## Notes for Cursor (and future me)

- Never touch the **internship** Railway backend.  
- New endpoints → **grad** backend only.  
- API URL → always via env / `lib/api.ts`, never hardcoded.  
- JWT key → `bomnous.jwt` everywhere.  
- Design tokens → `#0a0a0a` / `#7C3AED` / `#1a1a1a`.  
- Defence trail: this diary → `SCREENS_INDEX.md` → `screen-NN-*.md` → code.

**Screen doc index:** [SCREENS_INDEX.md](./SCREENS_INDEX.md) · [screen-00-architecture.md](./screen-00-architecture.md) through [screen-10-chat.md](./screen-10-chat.md)

---

*Last updated: 2026-05-19*
