# Screen 8 — Profile & Edit Profile

> **Living doc** — Update when profile screens change. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/(tabs)/profile.tsx`, `app/profile/edit.tsx` | **Last verified:** 15 May 2026

**Files:**  
- `app/(tabs)/profile.tsx` — Profile tab  
- `app/profile/edit.tsx` — Edit profile (stack)  
**Web reference:** [profile.html](https://bomnousshop.vercel.app/profile.html)

---

## Purpose

The **account centre**: who am I, am I a buyer or seller, where do I go next (wishlist, seller tools, sign out). Matches the web profile’s role as hub — not just auth.

---

## Profile tab — signed out

- BOMNOUS branding.  
- “Sign in to your account”.  
- Purple **Sign In** → login modal.

---

## Profile tab — signed in

- Avatar with **initials** (purple circle).  
- Full name (if set), `@username`, email.  
- **Buyer** or **Seller** pill.  
- **Edit** → edit screen.  
- **Menu:** My Wishlist, My Orders (placeholder alert), Become a Seller (buyers only).  
- **Seller tools** (sellers): Set up shop (if no shop), Seller Dashboard.  
- **Sign out** → clears JWT → login.

Loads user via `GET /api/users/me` (fallback `GET /users/profile`).

---

## Edit profile screen

**Fields (aligned with web):**

| Field | API field |
|-------|-----------|
| Full name | `full_name` |
| Username | `username` |
| Email | `email` |
| Phone | `phone` |
| City | `city` (NC city chips) |
| Bio | `bio` (max 150 chars) |

**Save:** `PUT /users/profile` → refresh auth store → toast “Profile updated! ✨” → back.

**Does NOT change:** `role` (backend limitation).

---

## API

| Action | Endpoint | Auth |
|--------|----------|------|
| Read profile | `GET /api/users/me` | Yes |
| Update | `PUT /users/profile` | Yes |
| Check shop (sellers) | `GET /shops/my` | Yes |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| One tab, two states | Same URL whether logged in or out — simpler mental model. |
| Dynamic tab label | Tab shows username when signed in (“Sign In” when out). |
| Edit on separate screen | Long form needs focus; matches web “Profile information” section. |
| Become a Seller → register?role=seller | Workaround until backend supports role upgrade. |

---

## Defence demo (45 seconds)

Profile signed in → Edit → change city/bio → Save → Seller tools OR Become a Seller path.

---

## Built vs planned

| Item | Status |
|------|--------|
| View profile, edit, sign out | **Built** |
| Profile photo upload | Planned (`profile_picture` in API schema) |
| My Orders | **Planned** |
| In-app buyer → seller upgrade | **Needs backend** |
| Language toggle (web EN/TR) | Planned |

---

## Related docs

- [screen-02-auth.md](./screen-02-auth.md)  
- [screen-09-seller.md](./screen-09-seller.md)  
- [screen-05-wishlist.md](./screen-05-wishlist.md)
