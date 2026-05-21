# PROJECT_DIARY.md — Bomnous Mobile

## Build Log

---

### 2026-05-20 — Feature Sprint: Loading Screen, Onboarding, i18n, Validators, Image Uploads, Follow a Shop, Seller Notifications

Built and wired the full onboarding and feature set across the app in a single session. A loading screen (`app/loading.tsx`) now shows on every cold start with a fade-in/pulse animation, checks if the user has seen onboarding, and routes accordingly. A five-screen swipeable onboarding flow (`app/onboarding.tsx`) introduces the app's key features before asking the user to create an account. Full EN/TR internationalisation was added via `lib/i18n.ts` (i18n-js + expo-localization), with a `LanguageToggle` component shown on the last onboarding screen and in Profile settings — tab labels and key strings update instantly without a restart. A dedicated `lib/validators.ts` module centralises all form rules (email, password, product name, price, description, image file, phone), and these validators now gate the login, register, and add-product forms with inline red errors on blur and submit. Image uploads to Supabase Storage landed via `lib/imageUpload.ts` (expo-image-picker); sellers can upload up to four product photos per listing, and buyers can update their avatar from the Profile screen. Seller order management got a "Mark as Ready" button on the Seller Dashboard: tapping opens a bottom-sheet modal where the seller sets a pickup window (HH:MM format), then the app calls `POST /api/orders/:id/notify-ready` to email the buyer — the backend endpoint still needs implementation on the grad backend (see A6 notes). A full follow-a-shop feature shipped with `context/FollowContext.tsx`, new API methods (`followShop`, `unfollowShop`, `getFollowerCount`, `getFollowingIds`), and a seller storefront page at `app/seller/[id].tsx` with a purple Follow/Following button that optimistically updates and shows the follower count.

---

## Future Improvements

### 1. Light / Dark Mode Toggle
The app currently uses a fixed dark theme (#0a0a0a background). A future improvement would
be adding a light mode with a full alternative token set, switchable via a toggle in Profile
settings and stored in AsyncStorage. This would improve accessibility and user preference
coverage but requires redesigning every screen with a second colour palette.

### 2. Delivery & Third-Party Logistics
Currently, Bomnous operates on a click-and-collect model where buyers pick up from the
seller's shop. A future improvement would integrate a third-party delivery partner (e.g. a
local courier API or a service like Shipday) to offer home delivery. This would require
delivery address collection at checkout, delivery status tracking, and seller-side dispatch
confirmation.

### 3. Full Social Seller Network (Pinterest-style)
Beyond the basic "Follow a Shop" feature, a future version could introduce a full social
layer — seller feeds, collections, reposts, and a discovery page ranked by engagement. This
would significantly increase retention and organic product discovery but requires a dedicated
feed algorithm, notification system, and considerable backend work.

### 4. Seller-to-Seller Connections & Community
Sellers could benefit from being able to connect with each other — sharing tips, cross-promoting
products, or running joint campaigns. This could be implemented as a private seller community
forum or direct messaging between verified sellers. Requires role-gated access and moderation.

### 5. In-App Checkout & Payment Processing
The current checkout flow is stubbed. A full implementation would integrate a payment gateway
(Stripe, Iyzico, or a local North Cyprus payment provider), handle order creation on payment
success, support refunds, and provide receipts. This is the highest-priority future improvement
for making Bomnous a fully transactional marketplace.
