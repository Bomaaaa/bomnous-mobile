# Screen 0 — App Architecture & Shared Foundation

> **Living doc** — Update when `app/_layout.tsx`, `lib/*`, or navigation changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md) · [SCREENS_INDEX.md](./SCREENS_INDEX.md)  
> **Status:** Built | **Last verified:** 15 May 2026

This document explains **how the whole Bomnous Mobile app is organised** — not one screen, but the skeleton every screen shares. Use it to answer jury questions about “architecture”, “why Expo”, and “how does data flow?”.

---

## What we built

A **React Native** mobile client (Expo SDK 54) that talks to the **same Railway backend** as the Bomnous Shops website. The app does **not** duplicate business logic on the phone — it is a **thin client**: UI + validation + token storage; the server is the source of truth.

---

## File structure (mental model)

| Folder / file | Role |
|---------------|------|
| `app/` | Every screen (Expo Router = file → route) |
| `app/(tabs)/` | Bottom-tab screens (Home, Search, Stylist, Cart, Profile) |
| `app/_layout.tsx` | Root stack: tabs + modals + seller + wishlist + chat |
| `lib/api.ts` | All HTTP calls to Railway |
| `lib/auth.ts` | Signed-in state, login/register/logout |
| `lib/marketplace.ts` | NC cities & shop categories (constants) |
| `lib/supabase.ts` | Optional chat client |
| `components/` | Reusable UI (auth tabs, success overlay) |

### All app route files (15)

| File |
|------|
| `app/_layout.tsx` |
| `app/(tabs)/_layout.tsx` |
| `app/(tabs)/index.tsx` |
| `app/(tabs)/search.tsx` |
| `app/(tabs)/stylist.tsx` |
| `app/(tabs)/cart.tsx` |
| `app/(tabs)/profile.tsx` |
| `app/product/[id].tsx` |
| `app/wishlist.tsx` |
| `app/auth/login.tsx` |
| `app/auth/register.tsx` |
| `app/profile/edit.tsx` |
| `app/seller/onboarding.tsx` |
| `app/seller/dashboard.tsx` |
| `app/chat/[sellerId].tsx` |

---

## Navigation design

**Tabs** = daily shopping (5 items).  
**Stack** = “go deeper” flows that hide the tab bar:

- Product detail  
- Wishlist (opened from Home ♥)  
- Login / Register (modals)  
- Seller onboarding & dashboard  
- Chat with a seller  

This matches common fashion apps: tabs for habit, stack for tasks.

---

## Data flow (one diagram in words)

1. User taps something on a screen.  
2. Screen calls `api.something()` from `lib/api.ts`.  
3. `api.ts` attaches JWT if needed, calls Railway, parses JSON.  
4. On success, screen updates React state → UI re-renders.  
5. Auth changes go through `lib/auth.ts` so Profile, Cart, and Wishlist stay in sync.

---

## `lib/api.ts` — key ideas

- **Single base URL** — one place to change environment.  
- **`ApiError`** — uniform errors for alerts and banners.  
- **Token cache** — JWT read once from AsyncStorage, reused in memory.  
- **`unwrapList()`** — backend sometimes returns `[...]` or `{ items: [...] }`.  
- **`getProductImage()`** — normalises image URLs for React Native `<Image />`.  
- **`AbortSignal`** — cancel requests when user leaves a screen.

---

## `lib/auth.ts` — key ideas

- States: `loading` | `authenticated` | `unauthenticated`.  
- `useAuth()` hook — any screen can subscribe.  
- `hydrateAuth()` on app start — no “flash of logged-out UI”.  
- `signOutAndRedirectToLogin()` — session expired → login immediately.

---

## Environment variables

Copy `.env.example` → `.env` in the project root. Restart Expo with cache clear after edits: `npx expo start -c`.

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_URL` | **Grad/staging backend** (your fork). If unset → internship **production** Railway URL. |
| `EXPO_PUBLIC_CLAUDE_API_KEY` | AI Stylist |
| `EXPO_PUBLIC_SUPABASE_URL` | Chat |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chat |

`lib/api.ts` exports `API_BASE_URL`, `API_ENV` (`production` \| `custom`), and `PRODUCTION_API_URL`. In dev, the active API is logged on startup.

---

## Alignment with web ([bomnousshop.vercel.app](https://bomnousshop.vercel.app))

| Web page | Mobile equivalent |
|----------|-------------------|
| Home / Discover | Home tab |
| Product | `product/[id]` |
| Auth | Login / Register modals |
| Profile | Profile tab + `profile/edit` |
| Seller onboarding | `seller/onboarding` |
| Seller dashboard | `seller/dashboard` |
| AI Stylist | Stylist tab |

---

## Planned (not in architecture yet)

- Order history API + screens  
- Virtual try-on pipeline  
- Push notifications  
- Offline catalogue cache  

---

## Jury Q&A cheat sheet

**Why React Native?** One codebase for iOS and Android; Expo speeds development and matches our Expo Router skill stack.

**Is the app secure?** Passwords never stored on device; only JWT. HTTPS to Railway. Protected routes send `Authorization: Bearer`.

**What if the server is down?** Each screen shows error + retry (Home, Search, Cart, etc.) — no silent failure.

**See also:** [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md), [SCREENS_INDEX.md](./SCREENS_INDEX.md)
