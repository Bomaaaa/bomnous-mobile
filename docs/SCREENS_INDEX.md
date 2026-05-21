# Bomnous Mobile — Screen Documentation Index

Use this during your **graduation defence**. Each `screen-*.md` file tracks one area: purpose, UX, APIs, demo script, and **built vs planned**.

**Living docs** — when you change code, update the matching screen file and [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md) changelog.

**Default API (internship live):** production Railway URL (see `PRODUCTION_API_URL` in `lib/api.ts`)  
**Grad API:** set `EXPO_PUBLIC_API_URL` in `.env` (see `.env.example`)  
**Web reference:** [bomnousshop.vercel.app](https://bomnousshop.vercel.app)  
**Last verified against codebase:** 15 May 2026

---

## The problem Bomnous solves

Fashion in **North Cyprus** is often sold via Instagram and WhatsApp. **Bomnous Mobile** centralises local catalogues, adds an **AI stylist**, and gives **sellers** onboarding + product tools — aligned with the web platform.

---

## Documentation map

| # | Document | Screen / feature | Source file(s) | Status |
|---|----------|------------------|----------------|--------|
| 00 | [screen-00-architecture.md](./screen-00-architecture.md) | App shell, libs, navigation | `app/_layout.tsx`, `lib/*` | **Built** |
| 01 | [screen-01-home-feed.md](./screen-01-home-feed.md) | Home catalogue | `app/(tabs)/index.tsx` | **Built** |
| 02 | [screen-02-auth.md](./screen-02-auth.md) | Login, register, JWT | `app/auth/*`, `lib/auth.ts` | **Built** |
| 03 | [screen-03-product-detail.md](./screen-03-product-detail.md) | Product page | `app/product/[id].tsx` | **Built** |
| 04 | [screen-04-search.md](./screen-04-search.md) | Search | `app/(tabs)/search.tsx` | **Built** |
| 05 | [screen-05-wishlist.md](./screen-05-wishlist.md) | Wishlist | `app/wishlist.tsx` | **Built** |
| 06 | [screen-06-cart.md](./screen-06-cart.md) | Cart | `app/(tabs)/cart.tsx` | **Built** (checkout stub) |
| 07 | [screen-07-stylist-ai.md](./screen-07-stylist-ai.md) | AI Stylist | `app/(tabs)/stylist.tsx` | **Built** (API key) |
| 08 | [screen-08-profile.md](./screen-08-profile.md) | Profile + edit | `app/(tabs)/profile.tsx`, `profile/edit.tsx` | **Built** |
| 09 | [screen-09-seller.md](./screen-09-seller.md) | Seller flows | `app/seller/*` | **Built** |
| 10 | [screen-10-chat.md](./screen-10-chat.md) | Messaging | `app/chat/[sellerId].tsx` | **Built** (Supabase env) |
| — | [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md) | Build log + snapshot | — | Living doc |

---

## User roles

| Role | How they join | Main screens |
|------|----------------|--------------|
| **Buyer** | Register → Buyer | Home, Search, Stylist, Cart, Wishlist, Profile |
| **Seller** | Register → Seller | Above + Onboarding + Dashboard |

**Backend:** `role` is set only at registration. “Become a Seller” on Profile opens register with `?role=seller` (new account workaround).

---

## Navigation map

```
App launch → hydrateAuth()
  └── Tabs (5) — header hidden per tab
        ├── Home ──────► /product/[id]
        │                  ♥ → /wishlist    🛍 → Cart tab
        ├── Search ────► /product/[id]
        ├── Stylist
        ├── Cart
        └── Profile ───► /profile/edit
                         ├── /wishlist
                         └── /seller/onboarding | /seller/dashboard
  └── Stack (no tab bar) — app/_layout.tsx
        ├── /wishlist
        ├── /auth/login | /auth/register (modals)
        ├── /seller/onboarding | /seller/dashboard
        └── /chat/[sellerId]   ← not linked from product yet
```

---

## 5-minute defence script

1. **Problem + architecture** — `screen-00` (1 min)  
2. **Buyer journey** — Home → Product → Cart/Wishlist (`01`, `03`, `05`, `06`) (1.5 min)  
3. **AI** — Stylist (`07`) (1 min)  
4. **Seller** — Register seller → Onboarding → Dashboard (`02`, `09`) (1 min)  
5. **Roadmap** — orders, try-on, chat link (`PROJECT_BUILD_DIARY.md`) (30 sec)

---

## Built vs planned (summary)

| Feature | Status |
|---------|--------|
| Product browse & search | **Built** |
| Product detail + cart + wishlist | **Built** |
| Auth (buyer/seller) + profile edit | **Built** |
| AI Stylist | **Built** (env key) |
| Seller onboarding + product CRUD | **Built** |
| Live chat UI | **Built** (Supabase env) |
| Checkout / orders | **Planned** |
| Virtual try-on | **Planned** |
| Product → Message seller | **Planned** |
| Buyer → seller (same account) | **Needs backend** |
| UI redesign | **Planned** |

---

## When you add a feature

1. Implement in `app/` or `lib/`.  
2. Update the numbered `screen-NN-*.md`.  
3. Add a dated line under **Changelog** in [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md).  
4. Adjust the table above if status changed.

---

*Last updated: 15 May 2026*
