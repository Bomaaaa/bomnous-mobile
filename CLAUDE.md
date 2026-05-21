# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

React Native + Expo Router (SDK 54) mobile app — grad project at Near East University 2026.
Fashion e-commerce marketplace for North Cyprus.
Full stack project — both mobile app and backend count toward grade.

## Novelty Features

1. AI Stylist — Groq API chat, RAG with real products (DONE)
2. Virtual try-on — photo upload + AI garment overlay (PLANNED)
3. Avatar fitting — 3D avatar with body measurements (PLANNED)
4. Local marketplace — North Cyprus sellers only (IN PROGRESS)

## Commands

```bash
# Primary dev command — replace IP with your local network address
REACT_NATIVE_PACKAGER_HOSTNAME=192.168.88.214 npx expo start -c

npx expo start --android
npx expo start --ios
npx expo start --web
npx expo start -c      # Clear cache — required after env var changes
```

No test or lint scripts are configured.

## Live URLs

- Internship frontend: https://bomnousshop.vercel.app
- Internship backend: https://bomnous-shops-ecommerce-backend-production.up.railway.app
- Grad backend: https://bomnous-grad-backend-production.up.railway.app

## Environment Variables

Copy `.env.example` to `.env`. Empty `EXPO_PUBLIC_API_URL` falls back to the internship Railway backend:

```
EXPO_PUBLIC_API_URL=          # Set to grad backend URL; empty = internship backend
EXPO_PUBLIC_GROQ_API_KEY=     # Enables AI Stylist tab (Groq)
EXPO_PUBLIC_CLAUDE_API_KEY=   # Legacy; stylist uses Groq
EXPO_PUBLIC_SUPABASE_URL=     # Enables real-time chat
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Always restart after `.env` changes: `npx expo start -c`

## Architecture

**Stack:** React Native + Expo SDK 54, TypeScript, Expo Router (file-based routing), React 19.

**Routing:** `app/` maps 1:1 to routes. `app/(tabs)/` contains the five bottom-tab screens. Dynamic routes use `[param].tsx` (e.g. `app/product/[id].tsx`, `app/chat/[sellerId].tsx`). Auth screens are modals in `app/auth/`.

**Auth:** `lib/auth.ts` is a hand-rolled store (no Redux/Context) using React 18's `useSyncExternalStore`. JWT is persisted under the key `bomnous.jwt` in AsyncStorage. Send as `Authorization: Bearer <token>`. Consumers call `useAuth()` to subscribe.

**API layer:** All network calls go through `lib/api.ts`. It reads `EXPO_PUBLIC_API_URL` to switch between the internship backend and the grad backend, and auto-attaches the JWT from the auth store.

**Chat:** `lib/supabase.ts` wraps a Supabase Realtime client (also handles profile picture storage), activated only when the env vars are present. The chat screen `app/chat/[sellerId].tsx` uses it directly.

**AI Stylist:** `lib/stylist.ts` — Groq (`llama-3.3-70b-versatile`) with RAG over real product data and guardrails; `app/(tabs)/stylist.tsx` calls `sendStylistMessage()`.

**Wishlist:** `context/WishlistContext.tsx` — shared heart state on Home, Search, Product detail; `app/wishlist.tsx` for full list.

**State:** Auth via `lib/auth.ts`; wishlist via `WishlistContext`; other screens use local `useState`/`useEffect` + `lib/api.ts`.

## File Structure

```
app/
  (tabs)/
    _layout.tsx           ← 5 tabs: Home, Search, Stylist, Cart, Profile
    index.tsx             ← DONE
    search.tsx            ← DONE
    stylist.tsx           ← DONE
    cart.tsx              ← DONE
    profile.tsx           ← DONE (+ avatar upload, language section)
  loading.tsx             ← DONE (animated cold-start)
  onboarding.tsx          ← DONE (5-screen onboarding)
  product/[id].tsx        ← DONE
  product/tryon/index.tsx ← Stub (virtual try-on teaser)
  tryon.tsx               ← Legacy stub route
  auth/
    login.tsx             ← DONE (+ validators)
    register.tsx          ← DONE (+ validators)
  wishlist.tsx            ← DONE
  chat/[sellerId].tsx     ← IN PROGRESS (Supabase Realtime)
  seller/
    dashboard.tsx         ← DONE (products, orders, mark ready modal)
    add-product.tsx       ← DONE (+ validators, image upload)
    [id].tsx              ← DONE (storefront + follow button)
lib/
  api.ts                  ← API calls + env switching (DONE)
  auth.ts                 ← JWT storage (DONE)
  stylist.ts              ← AI Stylist Groq client (DONE)
  i18n.ts                 ← EN/TR i18n singleton (DONE)
  validators.ts           ← Form validation rules (DONE)
  imageUpload.ts          ← Supabase Storage upload (DONE)
context/
  WishlistContext.tsx     ← Shared wishlist hearts (DONE)
  FollowContext.tsx        ← Seller follow state (DONE)
  I18nContext.tsx          ← i18n locale + re-render (DONE)
components/
  LanguageToggle.tsx      ← EN/TR language switcher (DONE)
```

## Backend API Endpoints

Both backends share the same endpoint structure. JWT-required endpoints need `Authorization: Bearer <token>`.

```
GET    /api/products/
GET    /api/products/{id}
GET    /api/products/search?q=
POST   /auth/register             {username, email, password, role:"buyer"}
POST   /auth/login                → returns JWT access_token
GET    /api/cart/                 JWT required
POST   /api/cart/                 JWT required
DELETE /api/cart/{id}             JWT required
GET    /api/wishlist/             JWT required
POST   /api/wishlist/             JWT required
DELETE /api/wishlist/{id}         JWT required
GET    /api/users/me              JWT required
PUT    /auth/upgrade-to-seller    JWT required (grad backend only)
```

## Database

- Internship DB: PostgreSQL on Railway — **do not modify**
- Grad DB: new PostgreSQL on Railway (copied from internship via `pg_dump`)
- All new backend endpoints go to grad backend only

## Status

**Done:**
- All 7 screens (Home, Search, Stylist, Cart, Profile, Product detail, Auth)
- AI Stylist with Groq API + guardrails + RAG
- Wishlist screen + shared heart toggles (Home, Search, Product detail)
- Cart wired (fetch, remove, checkout stub)
- Profile orders section + Become a Seller (`PUT /auth/upgrade-to-seller`)
- Virtual try-on teaser on Home + stub at `product/tryon`
- Environment-based API switching via `.env`
- Grad backend deployed to new Railway
- Grad database copied from internship
- Loading screen (`app/loading.tsx`) — animated cold-start with Bomnous wordmark
- Onboarding (`app/onboarding.tsx`) — 5 swipeable screens, dot indicators, Skip/Next/Get Started
- Language selection (EN/TR) with i18n — `lib/i18n.ts`, `context/I18nContext.tsx`, `components/LanguageToggle.tsx`
- Form validators — `lib/validators.ts` applied to login, register, add-product
- Image uploads — `lib/imageUpload.ts`, Supabase Storage (`avatars`, `products` buckets); profile avatar + product photos (up to 4)
- Email notification + pickup info (mobile side) — Mark as Ready button in seller dashboard; backend endpoint `POST /api/orders/:id/notify-ready` still needs implementation
- Follow a shop — `context/FollowContext.tsx`, `app/seller/[id].tsx`, follow API methods in `lib/api.ts`

**Remaining (in order):**
1. ~~Wishlist screen~~ — done
2. Buyer-seller chat — `app/chat/[sellerId].tsx` + Supabase Realtime
3. ~~Seller dashboard~~ — done (products CRUD, orders, mark ready)
4. ~~Buyer → seller role endpoint wired in `profile.tsx`~~ — done
5. Backend endpoints for follow, seller orders, order-ready notification (grad backend)
6. Virtual try-on implementation — `app/product/tryon/` (Fashn.ai or Replicate)
7. Avatar fitting
8. Full UI redesign pass
9. End to end testing

## Design Tokens

Dark-only UI:
- Background: `#0a0a0a` | Cards: `#1a1a1a`
- Primary accent: `#7C3AED` (deep purple)
- Icons: Expo Vector Icons (`Ionicons`)

## Path Aliases

`tsconfig.json` maps `@/*` to the project root, so imports can use `@/lib/api`, `@/components/...`, etc.

## Docs

`docs/` contains living documentation for every screen and the overall architecture. Start with `docs/screen-00-architecture.md` for data flow and `docs/SCREENS_INDEX.md` for the feature map.

## Rules

- Never touch the internship Railway backend or database
- Never hardcode API URLs — always use `EXPO_PUBLIC_API_URL`
- JWT key is always `"bomnous.jwt"`
- Ask before making changes to `lib/api.ts` or `lib/auth.ts`
