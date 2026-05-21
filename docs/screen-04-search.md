# Screen 4 — Search

> **Living doc** — Update when `app/(tabs)/search.tsx` changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/(tabs)/search.tsx` | **Last verified:** 15 May 2026

**File:** `app/(tabs)/search.tsx`  
**Web reference:** Search / Discover filters on [bomnousshop.vercel.app](https://bomnousshop.vercel.app)

---

## Purpose

North Cyprus shoppers often know *what* they want (“linen dress”, “men’s trainers”) but not *which shop* has it. Search queries the **server catalogue** so results stay accurate as inventory grows.

---

## What the user sees

- Search bar with clear button.  
- Same **category chips** as Home (visual consistency).  
- **Two-column grid** of results (same card style as Home).  
- States: idle hint, loading, empty (“no results”), error + retry.

---

## How it works

1. User types query → **debounce ~380ms** (avoids spamming the API on every keystroke).  
2. `api.searchProducts(q, { category })` → `GET /api/products/search?q=...`  
   Optional `category` query param when chip ≠ All/Sale.  
3. **Sale** chip: client-side filter on `on_sale` / `discount` flags (like Home).  
4. Tap result → `/product/{id}`.

---

## API

| Call | Endpoint | Auth |
|------|----------|------|
| Search | `GET /api/products/search?q=` | No |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Debounced search | Fewer requests, better battery, smoother typing. |
| Reuse Home grid styling | One visual language — users feel “same app”. |
| Server search (not local filter) | Scales when catalogue is large. |
| Category chips + server category | Combines quick filters with keyword search. |

---

## Defence demo (30 seconds)

Search tab → type “dress” → show results → change category chip → open product.

---

## Built vs planned

| Item | Status |
|------|--------|
| Keyword + category search | **Built** |
| Search history | Planned |
| Voice search | Planned |
| Aesthetic / tag filters (web has aesthetic routes) | Planned (`aesthetic`, `tag` exist on backend OpenAPI) |

---

## Related docs

- [screen-01-home-feed.md](./screen-01-home-feed.md)  
- [screen-03-product-detail.md](./screen-03-product-detail.md)
