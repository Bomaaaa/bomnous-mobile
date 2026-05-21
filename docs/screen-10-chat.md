# Screen 10 — Buyer–Seller Chat

> **Living doc** — Update when chat or Supabase integration changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built (needs Supabase env) | **Source:** `app/chat/[sellerId].tsx` | **Last verified:** 15 May 2026

**File:** `app/chat/[sellerId].tsx`  
**Route:** `/chat/{sellerId}?sellerName=...`  
**Data:** Supabase Realtime (not Railway)

---

## Purpose

North Cyprus fashion often starts on **WhatsApp**. In-app chat keeps discovery on Bomnous while letting buyers ask sizing, stock, or pickup questions — **before** visiting the physical boutique.

---

## What the user sees

- Header: **seller name** (from query param).  
- Message list: **buyer right (purple)**, **seller left (dark)**.  
- Empty hint when no messages yet.  
- Text input + send.  
- Signed out → Sign in CTA.  
- If Supabase not configured → clear configuration message.

---

## How it works

1. Requires authenticated user (`useAuth`).  
2. Load thread: Supabase `messages` table filtered by `(sender_id, receiver_id)` pairs.  
3. **Realtime:** subscribe to `INSERT` on `messages` for live updates.  
4. Send: `insert` row with `sender_id`, `receiver_id`, `content`, `created_at`.

**Table shape (expected):**

| Column | Type |
|--------|------|
| id | uuid/string |
| sender_id | user id |
| receiver_id | user id |
| content | text |
| created_at | timestamp |

---

## Environment

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_SUPABASE_URL` | Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Anon key + RLS policies |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Supabase vs Railway for chat | Realtime subscriptions; relational messages; common pattern. |
| Separate from REST cart/products | Chat has different scaling/auth needs. |
| Stack screen with seller id in URL | Deep link from product detail later. |

---

## Defence demo

Explain architecture even if demo env lacks Supabase: show code path + explain RLS + “Message seller” from product as next wire-up.

---

## Built vs planned

| Item | Status |
|------|--------|
| Chat UI + send + realtime | **Built** (with env) |
| Link from product detail | **Planned** |
| Image messages | Planned |
| Read receipts | Planned |
| Push notifications | Planned |

---

## Related docs

- [screen-03-product-detail.md](./screen-03-product-detail.md)  
- [screen-09-seller.md](./screen-09-seller.md)  
- [screen-00-architecture.md](./screen-00-architecture.md)
