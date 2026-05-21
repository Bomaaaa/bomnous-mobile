# Screen 9 — Seller Onboarding & Dashboard

> **Living doc** — Update when seller flows change. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/seller/onboarding.tsx`, `app/seller/dashboard.tsx` | **Last verified:** 15 May 2026

**Files:**  
- `app/seller/onboarding.tsx`  
- `app/seller/dashboard.tsx`  
**Web reference:**  
- [onboarding.html](https://bomnousshop.vercel.app/onboarding.html)  
- [seller.html](https://bomnousshop.vercel.app/seller.html)

---

## Purpose

**Sell smarter** side of the thesis: local boutiques get a structured path to go from “I registered” to “my shop is live with products” — mirroring the web seller journey, optimised for mobile steps.

**Backend rule:** **One shop per seller account** (`GET /shops/my` returns a single shop).

---

## Part A — Seller onboarding (5 steps)

| Step | Title | What user enters |
|------|--------|------------------|
| 1 | Welcome | Introduction only |
| 2 | Basics | Shop name, description, city (Lefkoşa, Girne, …) |
| 3 | Contact | WhatsApp, phone (at least one required) |
| 4 | Categories | Multi-select (Women’s, Men’s, …) |
| 5 | Success | “Your shop is live!” |

**Create shop:** `POST /shops/` (fallback `POST /shops/create`) with JWT.

**Feedback:**

- Green/red **banner** during create.  
- Spinner on **Create my shop** button.  
- On success → step 5 → **Go to my dashboard**.  
- On **401/403** → `signOutAndRedirectToLogin()` (no manual back stack).  
- If shop already exists (409) → treat as success when `GET /shops/my` returns a shop.

**Entry points:**

- Register as **Seller** → after celebration → `/seller/onboarding`.  
- Profile → **Set up your shop** (seller without shop).  
- Dashboard redirects here if no shop.

---

## Part B — Seller dashboard

**Gate:** `role === seller` only.

**Shows:**

- Shop name / location.  
- Stats: product count, messages received (Supabase count if configured).  
- **Add product** form: name, price, category, image URL, description → `POST /api/products/` with `shop_id`.  
- **List** of my products → edit (`PUT`) / delete (`DELETE`).  
- `GET /api/products/my-products`.

**Product create** includes `stock`, `shop_id`, default `image_url` per backend schema.

---

## API summary

| Action | Endpoint | Auth |
|--------|----------|------|
| Get my shop | `GET /shops/my` | Yes |
| Create shop | `POST /shops/` | Yes |
| Update shop | `PUT /shops/{id}` | Yes |
| My products | `GET /api/products/my-products` | Yes |
| Create product | `POST /api/products/` | Yes |
| Update / delete | `PUT/DELETE /api/products/{id}` | Yes |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Wizard vs one long form | Mobile-friendly; matches web steps; reduces abandonment. |
| Redirect if shop exists | Avoid duplicate shop creation. |
| Immediate login on expired JWT | Sellers were stuck — fixed for UX. |
| Dashboard gated by role | Buyers cannot list products accidentally. |

---

## Defence demo (2 minutes)

1. Register **Seller** → onboarding → create shop → success.  
2. Dashboard → add product → show in list → edit/delete.  
3. Mention one shop per account (backend design).

---

## Built vs planned

| Item | Status |
|------|--------|
| 5-step onboarding | **Built** |
| Product CRUD | **Built** (core fields) |
| Web fields: stock, tags, aesthetics, hover image | **Partial** — can extend form |
| View public shop page | Planned |
| Order management for sellers | Planned |
| Analytics dashboard | Planned |

---

## Related docs

- [screen-02-auth.md](./screen-02-auth.md)  
- [screen-08-profile.md](./screen-08-profile.md)  
- [screen-10-chat.md](./screen-10-chat.md)
