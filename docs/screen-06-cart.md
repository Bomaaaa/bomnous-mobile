# Screen 6 — Cart (Shopping Bag)

> **Living doc** — Update when `app/(tabs)/cart.tsx` changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built (checkout stub) | **Source:** `app/(tabs)/cart.tsx` | **Last verified:** 15 May 2026

**File:** `app/(tabs)/cart.tsx`  
**Tab:** Cart (bag icon)

---

## Purpose

Collects items the buyer intends to purchase. It is the bridge between **browsing** and **checkout**. Even before payment exists, the cart proves the full buyer loop: discover → save → bag.

---

## What the user sees

**Signed out:**  
- Explanation + Sign In.

**Signed in:**  
- List of lines: image, name, quantity, line price.  
- **Remove** per line (trash).  
- **Bag total** at bottom.  
- **Checkout** button → currently shows **“Coming soon”** (honest stub).  
- Empty bag message.  
- Error + retry.

---

## How it works

1. On focus, `api.getCart()` → `GET /api/cart/`.  
2. Each item may include nested `product` for display.  
3. Remove: `api.removeCartItem(cartRowId)` → `DELETE /api/cart/{cartRowId}`.  
4. Totals computed on device from `price × quantity`.

---

## API

| Action | Endpoint | Auth |
|--------|----------|------|
| List | `GET /api/cart/` | Yes |
| Add (from product) | `POST /api/cart/` | Yes |
| Remove | `DELETE /api/cart/{id}` | Yes |

Backend also has `POST /orders/` — **not wired in mobile yet**.

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Tab (not stack) | Bag is a primary destination — one tap from anywhere. |
| Checkout stub vs fake payment | Jury sees honesty; avoids broken “pay now”. |
| Reload on focus | Cart stays fresh after adding from product. |
| Line totals on client | Works even if API omits subtotal field. |

---

## Defence demo (30 seconds)

Sign in → product → Add to cart → Cart tab → show lines → remove one → mention checkout planned.

---

## Built vs planned

| Item | Status |
|------|--------|
| View / remove cart | **Built** |
| Checkout button UI | **Stub** — shows “Coming soon” alert (`onCheckout` in `cart.tsx`) |
| Real checkout + payment | **Planned** (`POST /orders/` on backend) |
| Quantity stepper | Planned |
| North Cyprus delivery options | Planned |

---

## Related docs

- [screen-03-product-detail.md](./screen-03-product-detail.md)  
- [screen-02-auth.md](./screen-02-auth.md)
