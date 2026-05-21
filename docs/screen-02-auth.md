# Screen 2 — Authentication (Bomnous Mobile)

> **Living doc** — Update when `app/auth/*`, `lib/auth.ts`, or auth components change. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built | **Source:** `app/auth/login.tsx`, `app/auth/register.tsx`, `lib/auth.ts` | **Last verified:** 15 May 2026

This document explains, in plain English, every file built for Screen 2 of
the Bomnous Mobile app — the part of the app that lets a user register and
sign in to their existing Bomnous Shops account.

---

## What is "Screen 2", really?

Screen 2 is actually three coordinated pieces:

1. **A login modal** the user can open from anywhere in the app.
2. **A register modal** that lives next to it.
3. **A small library** (`lib/auth.ts`) that remembers whether the user is
   signed in, and tells every other screen about it.

The same backend already used by the Bomnous Shops website does the actual
checking of email and password. The mobile app just collects them, sends
them to Railway, and stores the "ID card" (JWT token) it gets back.

---

## `lib/auth.ts` — The auth state manager
**What it does:** Holds the single, app-wide answer to the question
"is the user signed in?". Every screen that needs to know reads from here.

**How it works (step by step):**
1. When the app starts, it asks the phone's on-device storage for a saved
   login token. If one exists, the state flips to "authenticated"; if not,
   to "unauthenticated".
2. When the user types their email and password into the Login screen and
   taps Sign in, that screen calls our `login()` function. The function
   calls the Railway backend, receives the token, saves it to storage and
   in memory, and flips the state to "authenticated".
3. Any other screen using the `useAuth()` hook re-renders automatically.
   For example, the Profile tab instantly switches from the "Sign in"
   screen to the "Welcome back" screen.
4. When the user taps Sign out, the same process runs in reverse — the
   token is wiped and the state flips back to "unauthenticated".

**Key technical decisions:**
- **One global store, no React Context provider.** Auth is needed by
  basically every screen. Wrapping the entire app in a context provider
  works but adds a layer of nesting and re-render overhead. Instead we use
  React 18's `useSyncExternalStore` — a small, official hook designed for
  exactly this case. It guarantees that every part of every screen sees
  the same auth value at the same time (no "torn" UI where some buttons
  think the user is signed in and others don't).
- **Separation of concerns.** `lib/api.ts` only knows how to talk to the
  backend. `lib/auth.ts` only knows about auth state. Screens only know
  how to display UI. Each piece is replaceable without rewriting the
  others.
- **Friendly error translation.** `describeAuthError()` converts raw
  backend errors like "401 Unauthorized" into human messages like "Wrong
  email or password." A user should never see jargon.
- **Two-step register fallback.** Some backends return a token directly
  from `/register`; others require a follow-up `/login`. Our register
  function handles both — the screen calling it doesn't need to know
  which one happened.
- **`role` is chosen on the Register screen.** The backend wants
  `{ username, email, password, role }` on `POST /auth/register`.
  The user picks **Buyer** or **Seller** (aligned with
  [bomnousshop.vercel.app auth](https://bomnousshop.vercel.app/auth.html)).
  `lib/auth.ts` passes that role through unchanged.
- **`signOutAndRedirectToLogin()`.** When a protected call returns
  401/403 (expired JWT), the app clears the session and opens the login
  modal immediately — used heavily in seller onboarding.

---

## `app/auth/login.tsx` — The Login modal
**What it does:** Collects the user's email and password, validates them
on the phone, and signs them in.

**How it works:**
1. The screen renders a branded modal with a "BOMNOUS" wordmark, a close
   button, a title ("Welcome back"), an email field, a password field
   with a show/hide eye, and a single purple "Sign in" button.
2. As the user types, the screen checks whether the email looks valid and
   the password is long enough. The Sign-in button stays a muted purple
   until both are satisfied. This stops the user from sending half-empty
   forms to the server.
3. When the user taps Sign in:
   - The button shows a white spinner — the user knows the app is doing
     something.
   - The inputs become read-only so the user can't accidentally edit a
     field mid-submit.
   - `lib/auth`'s `login()` is called.
4. If it succeeds, the modal slides back down. The user lands back where
   they were before being asked to sign in, now authenticated.
5. If it fails, a friendly red banner appears with the reason ("Wrong
   email or password.") and the user can try again.
6. A footer link lets the user jump to the Register screen if they don't
   yet have an account.

**Key technical decisions:**
- **Modal presentation, not a full route.** Authentication is a brief
  interruption, not a destination. A modal that slides up and back down
  feels less heavy than navigating to a new page and back.
- **`KeyboardAvoidingView`.** Mobile keyboards eat half the screen. This
  React Native primitive automatically pushes the form up when the
  keyboard opens, so the input the user is typing in is always visible.
- **Purple border on focus.** A subtle, premium way to show which field
  is active. No big halos or shadows — just a thin coloured edge.
- **`autoComplete`, `textContentType`, `keyboardType` props.** These
  tell iOS and Android what kind of data each field holds, so the OS can
  offer the right keyboard (email vs. text), the right autofill
  suggestions (saved passwords), and the right capitalisation rules.
- **Show/hide password.** A masked field is unreadable. A tiny eye icon
  lets the user briefly peek without sacrificing privacy.
- **Disabled state for the submit button.** Instead of letting users
  submit empty forms and showing them an error, we prevent the action
  until the form is valid. Cheaper for the server, kinder to the user.

---

## `components/AuthModeTabs.tsx` — Sign in / Create account switcher
**What it does:** A two-segment control at the top of both auth modals,
matching the web auth page layout.

**How it works:** Tapping **Sign in** or **Create account** uses
`router.replace` so the user does not stack multiple auth screens in the
back history.

---

## `components/AuthSuccessCelebration.tsx` — Post-register success
**What it does:** A short full-screen success moment after account
creation (fashion-app best practice: auto sign-in, celebrate, then enter
the app — do **not** send users back to Sign in).

**How it works:**
- Buyer: “You're in! ✨” → auto-navigate to home tabs after ~2 seconds.
- Seller: “Welcome, seller ✨” → auto-navigate to **seller onboarding**.
- If the backend returns no token, user is sent to login with a message.

---

## `app/auth/register.tsx` — The Register modal
**What it does:** Creates a new account with **Buyer** or **Seller** type.

Backend payload:

```
{ "username": "...", "email": "...", "password": "...", "role": "buyer" | "seller" }
```

**How it works:** Mostly the same flow as Login. The extra pieces are:
- A "Username" field at the top with live validation rules: 3–20
  characters, letters/numbers/underscores only. If the user types
  something that breaks the rules, the field gets a subtle red border and
  a tiny help line appears underneath ("3–20 characters · letters,
  numbers and underscores only.").
- A "Confirm password" field that mirrors the password field. If the two
  don't match, the second field also gets the red border and a
  "Passwords don't match." hint.
- A small legal footnote at the bottom referring to the Bomnous Shops
  Terms of Service and Privacy Policy (a placeholder for the real legal
  URLs the marketplace will publish).

**Key technical decisions:**
- **Username chosen as the public handle.** The backend identifies users
  by `username`, which is also what we display across the app (next to
  reviews, in chat, on the Profile tab). Email stays private — it's only
  used to sign in.
- **Restricted character set for usernames.** No spaces, no exotic
  punctuation. Keeps usernames safe to drop into URLs (`/u/jane_doe`)
  and avoids the ambiguity of "is this jane.doe or jane_doe?" in chat
  mentions.
- **Why "Confirm password" exists.** A masked password field hides typos.
  Forcing the user to type it twice catches almost all typos before the
  account is created. Standard practice on every reputable e-commerce
  app.
- **`autoComplete="password-new"`.** Tells the phone's password manager
  "this is a fresh password — feel free to suggest a strong one and save
  it" rather than autofilling an old one.
- **Validation runs continuously, not just on submit.** The user gets
  immediate feedback (button enabled, hints appearing) as they type. They
  never have to guess what's still wrong.
- **Account type selector (Buyer / Seller).** Two tappable cards with
  short descriptions (“Shop & save favourites” vs “List your shop”).
  Deep link: `/auth/register?role=seller` from Profile → Become a Seller.
- **No blocking alert on success.** Uses `AuthSuccessCelebration` then
  automatic navigation (see component above).
- **`router.replace` between login and register.** When the user
  navigates "login → register → login → register", we don't want each
  step to pile up in the back-stack. `replace` keeps the stack flat so
  pressing the close button always returns to the original screen.

---

## `app/(tabs)/profile.tsx` — Profile hub
**What it does:** Account centre — aligned with
[web profile](https://bomnousshop.vercel.app/profile.html).

**Signed out:** BOMNOUS branding, “Sign in to your account”, purple Sign In button.

**Signed in:**
- Avatar with initials, full name (if set), `@username`, email.
- **Buyer / Seller** role pill.
- **Edit** → `app/profile/edit.tsx`.
- Menu: My Wishlist, My Orders (placeholder), Become a Seller (buyers only).
- **Seller tools:** Set up your shop (if seller, no shop yet), Seller Dashboard.
- Sign out → clears JWT → login modal.

Loads profile via `GET /api/users/me` (fallback `/users/profile`).

---

## `app/profile/edit.tsx` — Edit profile
**What it does:** Updates the user via `PUT /users/profile`.

**Fields:** Full name, username, email, phone, city (NC city chips), bio (150 chars).

**On save:** Refreshes auth store; shows “Profile updated! ✨” toast; returns to Profile.

**Note:** This endpoint does **not** change `role`. Buyer → seller still requires registering as seller or a future backend upgrade endpoint.

---

## Updated: `app/_layout.tsx`
**What changed:**
1. `hydrateAuth()` on app start.
2. Login / Register modals — custom headers, no system title bar.
3. Stack routes: `profile/edit`, `seller/onboarding`, `seller/dashboard`, `wishlist`, `chat/[sellerId]`.

---

## End-to-end demo paths

### Buyer registration
1. Profile → **Create account** (or AuthModeTabs → Create account).
2. Choose **Buyer**, fill username / email / password / confirm.
3. Tap **Create account** → success overlay → land on **Home**.
4. Profile shows Buyer pill, Edit, Wishlist, Sign out.

### Seller registration
1. Same flow but choose **Seller**.
2. Success overlay → **Seller onboarding** (5 steps) → **Create my shop**.
3. On success → **Your shop is live!** → **Seller dashboard**.

### Session expiry (seller onboarding)
If JWT is invalid during shop creation, the app **immediately** opens Sign in (no manual back navigation).

### Persistence
Closing and reopening the app keeps the user signed in (`bomnous.jwt` in AsyncStorage).

---

## Related documentation

- **[SCREENS_INDEX.md](./SCREENS_INDEX.md)** — full screen map + defence script.
- **[PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)** — chronological build log.
- **[screen-08-profile.md](./screen-08-profile.md)** — Profile tab + edit (split from this doc).
