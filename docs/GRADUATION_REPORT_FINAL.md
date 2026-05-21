# SOFTWARE DEVELOPMENT PROJECT REPORT
**(SDLC-Based Graduation Project)**

**Project Title:** Bomnous Shops — AI-Based Local Fashion Discovery Application

**Student:** Boma Beyonce Bobmanuel

**Student ID:** [Your Student ID]

**Department:** Computer Programming

**Supervisor:** Dr. Seren Başaran

**University:** Near East University

**Year:** 2026

---

## ABSTRACT

Bomnous Shops is a mobile application that uses artificial intelligence to help users discover clothing from local fashion shops in North Cyprus. The app is built on a simple but urgent observation: fashion is the largest e-commerce category in Cyprus — holding 31.4% of market revenue in 2025 — yet 81% of local shoppers buy from overseas platforms because local inventory is difficult to find and compare. Local sellers, both traditional boutiques and Instagram-based informal shops, have no proper digital platform to reach buyers. Bomnous Shops is built to change that.

The system was developed following the Software Development Life Cycle (SDLC) methodology, covering requirements analysis, system design, implementation, testing, and deployment. The solution follows a **three-tier architecture**: a **React Native (Expo SDK 54)** mobile client, a **Python FastAPI** backend deployed on Railway, and a **PostgreSQL** database. Additional services include **Groq** (llama-3.3-70b-versatile) for the AI stylist and **Supabase** for real-time buyer–seller messaging and image storage.

Key implemented features include: user authentication (JWT), product browsing and search with category filters, an **AI stylist ("Lyra")** that recommends real in-catalog products via Retrieval-Augmented Generation (RAG), wishlist and cart management, demo checkout and order history, seller onboarding and product management dashboard, a local shops directory, seller storefronts, follow-a-shop, bilingual support (English/Turkish), and an animated onboarding flow. A virtual try-on module is implemented as an interactive UI prototype, with full AI garment overlay planned as a future enhancement.

Testing was performed through structured manual test scenarios on physical devices and emulators. Results demonstrate that the system meaningfully improves fashion discovery for North Cyprus buyers while providing local sellers with a practical, AI-powered digital storefront for the first time.

**Keywords:** mobile application, e-commerce, AI recommendations, local marketplace, React Native, FastAPI, North Cyprus

---

## 1. INTRODUCTION

### 1.1 Background

Fashion retail in North Cyprus is caught between two problems. Traditional boutiques are losing ground without digital tools, while a growing number of sellers operate entirely through Instagram pages and WhatsApp chats — posting products manually, taking orders over messages, and reaching only the followers they already have. Neither group has the infrastructure to compete in a market where 68.2% of transactions now happen on smartphones and consumer expectations have shifted firmly toward personalised, mobile-first digital shopping.

The result is a market where fashion demand exists — millennials in the region spend approximately €1,334 annually on fashion, Gen Z around €1,000 — but 81% of that spending flows to overseas platforms like Shein and Zara because local options are invisible, unorganised, and difficult to discover. Bomnous Shops is built to recapture that demand for local sellers.

### 1.2 Problem Statement

The core problem is fragmentation and invisibility. North Cyprus fashion has no central discovery point — local products are scattered across Instagram feeds, WhatsApp conversations, and individual shop windows with no search, no filter, and no AI layer to connect buyers with what they actually want. Specifically:

- 81% of shoppers buy from overseas because local assortment is hard to find, not because they prefer global brands
- Product listings are spread across Instagram pages and WhatsApp chats with no unified browsing or search experience
- Buyers must physically visit stores or message sellers individually just to get basic product information
- Local sellers — both boutiques and Instagram-based — have no proper tools to manage inventory, reach new customers, or compete with global platforms
- Despite 68.2% of transactions happening on mobile, no local fashion platform exists that is built mobile-first for the North Cyprus market

The result is avoidable money leaving the local economy — spent on overseas platforms simply because local fashion is too hard to discover.

### 1.3 Project Objectives

Bomnous Shops is built to directly solve these problems. The objectives of this project are:

1. Develop a **cross-platform mobile application** that centralises fashion discovery from local North Cyprus shops into one accessible platform
2. Build an **AI shopping assistant ("Lyra")** using Retrieval-Augmented Generation (RAG) that recommends real clothing from nearby shops based on user preferences — style, size, budget, and occasion — in natural conversational language
3. Provide sellers with a **no-code product management dashboard** so that any seller — boutique owner or casual Instagram seller — can list and manage products without technical expertise
4. Support **buyer–seller interaction** through in-app real-time messaging powered by Supabase Realtime
5. Implement core e-commerce flows: **wishlist, cart, demo checkout, and order tracking**
6. Promote **local marketplace identity** via a shops directory, seller storefronts, and follow-a-shop functionality
7. Apply **SDLC phases** with full documentation, UML diagrams, testing, and cloud deployment
8. Deliver a **virtual try-on UI prototype** as a foundation for future AI garment overlay integration

### 1.4 Scope

**In scope:** Buyer/seller roles, JWT auth, catalog/search, AI Stylist with RAG, cart/wishlist/demo checkout, order tracking, seller dashboard, shops directory, follow-a-shop, real-time chat (Supabase), EN/TR i18n, animated onboarding, and virtual try-on UI prototype.

**Out of scope / future work:** Real payment gateway, AI-powered garment overlay (Fashn.ai/Replicate), 3D avatar fitting, full admin panel, automated CI/CD test suite.

---

## 2. SOFTWARE DEVELOPMENT LIFE CYCLE (SDLC)

This project follows the **Waterfall SDLC model** with iterative refinement during the implementation phase, as new requirements emerged from continuous testing on physical devices.

| Phase | Activities |
|-------|------------|
| Requirements | Problem definition, buyer/seller user stories, market research |
| Design | Three-tier architecture, API contract, UML diagrams, ER model |
| Implementation | React Native mobile app, FastAPI backend, Supabase, Groq AI integration |
| Testing | Manual functional testing on physical devices and emulators, API smoke tests |
| Deployment | Railway (API + PostgreSQL), Expo for mobile distribution |
| Maintenance | Bug fixes, iterative feature additions, documentation |

---

## 3. PROJECT PLANNING

### 3.1 Gantt Chart (10 Weeks)

| Task | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 | W9 | W10 |
|------|----|----|----|----|----|----|----|----|----|-----|
| Requirements Analysis | █ | | | | | | | | | |
| System & API Design | | █ | █ | | | | | | | |
| Database Design | | | █ | | | | | | | |
| Mobile UI Development | | | | █ | █ | | | | | |
| Backend Development | | | | █ | █ | █ | | | | |
| AI + Chat Integration | | | | | | █ | █ | | | |
| Testing | | | | | | | | █ | █ | |
| Deployment & Documentation | | | | | | | | | | █ |

### 3.2 PERT Network Diagram

**Task dependencies:**

| Task | Activity | Dependency |
|------|----------|------------|
| A | Requirements Analysis | — |
| B | System Design | A |
| C | Database & API Design | B |
| D | Mobile UI Development | C |
| E | Backend Development | C |
| F | System Integration | D, E |
| G | Testing | F |
| H | Deployment | G |

**Critical Path:** A → B → C → D → F → G → H

---

## 4. SYSTEM REQUIREMENTS

### 4.1 Functional Requirements

| ID | Requirement | Status |
|----|-------------|--------|
| FR1 | User registration and login with JWT | Done |
| FR2 | Home feed with product categories | Done |
| FR3 | Product search with filters | Done |
| FR4 | AI Stylist with RAG over real products | Done |
| FR5 | Product detail view with images | Done |
| FR6 | Add to cart, cart management | Done |
| FR7 | Wishlist (save/unsave products) | Done |
| FR8 | Demo checkout and order history | Done |
| FR9 | Cancel pending orders | Done |
| FR10 | Seller registration and onboarding | Done |
| FR11 | Seller product CRUD with image upload | Done |
| FR12 | Seller orders dashboard + mark-ready | Done |
| FR13 | Local shops directory and storefronts | Done |
| FR14 | Follow a shop | Done |
| FR15 | Buyer–seller real-time chat | Done |
| FR16 | EN/TR bilingual support | Done |
| FR17 | Animated loading and onboarding screens | Done |
| FR18 | Virtual try-on UI prototype | Prototype |

### 4.2 Non-Functional Requirements

| Category | Description | Implementation |
|----------|-------------|----------------|
| Performance | Screen load < 2s on Wi-Fi | Image CDN URLs, API pagination |
| Security | JWT authentication on protected routes | Bearer token in AsyncStorage |
| Usability | Dark UI with tab navigation, accessible to all ages | Expo Router, purple accent (#7C3AED) |
| Scalability | Cloud-hosted backend and database | Railway + PostgreSQL |
| Maintainability | Centralised API module and documentation | `lib/api.ts`, `docs/` folder |
| Accessibility | Bilingual interface | `lib/i18n.ts`, `context/I18nContext.tsx` |

---

## 5. SYSTEM DESIGN

### 5.1 Architecture

The system follows a **three-tier architecture**:

```
Mobile Client (React Native + Expo SDK 54)
          │  HTTPS + JWT Bearer Token
          ▼
   FastAPI Backend (Railway)
          │  SQL Queries
          ▼
   PostgreSQL Database (Railway)
          │
   ┌──────┴──────────┐
Groq API          Supabase
(AI Stylist)   (Chat + File Storage)
```

- **Presentation Layer:** React Native mobile app with Expo Router file-based navigation
- **Business Logic Layer:** Python FastAPI serving RESTful JSON endpoints
- **Data Layer:** PostgreSQL on Railway; Supabase for real-time messaging and image storage

### 5.2 Technology Stack

| Layer | Technology |
|-------|------------|
| Mobile | React Native, Expo SDK 54, TypeScript, Expo Router |
| Backend | Python 3, FastAPI |
| Database | PostgreSQL (Railway) |
| AI Stylist | Groq — llama-3.3-70b-versatile |
| Real-time Chat & Storage | Supabase Realtime + Supabase Storage |
| Deployment | Railway (API + DB); Expo (mobile) |
| Auth | JWT (hand-rolled store via `lib/auth.ts`) |

---

## 6. UML DIAGRAMS

### 6.1 Use Case Diagram

**Actors:** Guest, Buyer, Seller, AI System (Groq), Supabase

```
                    +--------------------------------------+
Guest  ------>      | Browse Products                      |
Guest  ------>      | View Shop Storefront                 |
Buyer  ------>      | Register / Login                     |
Buyer  ------>      | Search & Filter Products             |
Buyer  ------>      | Chat with AI Stylist (Lyra)          |
Buyer  ------>      | Add to Cart / Checkout               |
Buyer  ------>      | Save to Wishlist                     |
Buyer  ------>      | Follow a Shop                        |
Buyer  ------>      | Message Seller                       |
Seller ------>      | Register / Upgrade to Seller         |
Seller ------>      | Add / Edit / Delete Products         |
Seller ------>      | View Orders & Mark Ready             |
                    +--------------------------------------+
```

### 6.2 Activity Diagram — Product Search

```
Start
  |
User enters search query
  |
App sends request to FastAPI /api/products/search?q=
  |
Database executes ILIKE query
  |
Results found?
  /          \
Yes           No
 |             |
Display      Show "No results" message
results
  |
User selects product
  |
Product detail screen loads
  |
End
```

### 6.3 Sequence Diagram — AI Stylist Interaction

```
User → Mobile App → Groq API → Product DB (via RAG)
  1. User types style query
  2. App calls sendStylistMessage() in lib/stylist.ts
  3. RAG fetches real products from API
  4. Groq generates recommendation referencing actual catalog items
  5. App displays response with tappable [PRODUCT:id] links
```

### 6.4 Class Diagram (Simplified)

```
User
  - userID, name, email, password, role

Shop
  - shopID, sellerID, storeName, description, avatar

Product
  - productID, shopID, name, price, size, category, images[]

CartItem
  - cartItemID, userID, productID, quantity

WishlistItem
  - wishlistItemID, userID, productID

Order
  - orderID, userID, status, total, createdAt

OrderItem
  - orderItemID, orderID, productID, quantity, price

ShopFollow
  - followID, userID, shopID

Message (Supabase)
  - messageID, buyerID, sellerID, content, timestamp
```

**Relationships:**
- Seller (User with role=seller) creates → Shop
- Shop 1 — M Product
- User M — M Product (via CartItem, WishlistItem)
- User 1 — M Order
- Order 1 — M OrderItem
- User M — M Shop (via ShopFollow)

---

## 7. DATABASE DESIGN

### 7.1 ER Diagram (Simplified)

**PostgreSQL tables (Railway):**

| Table | Key Fields |
|-------|-----------|
| users | id, username, email, password_hash, role |
| shops | id, seller_id (FK → users), name, description |
| products | id, shop_id (FK → shops), name, price, size, category, images |
| cart_items | id, user_id, product_id, quantity |
| wishlist_items | id, user_id, product_id |
| orders | id, user_id, status, total |
| order_items | id, order_id, product_id, quantity, price |
| shop_follows | id, user_id, shop_id |

**Supabase (separate project — real-time):**

| Table | Key Fields |
|-------|-----------|
| messages | id, buyer_id, seller_id, content, created_at |

### 7.2 Relationships

- Shop **1 — M** Product
- User **M — M** Product (through cart_items, wishlist_items)
- User **1 — M** Order; Order **1 — M** OrderItem
- User **M — M** Shop (through shop_follows)

---

## 8. IMPLEMENTATION

### 8.1 Backend — `bomnous-grad-backend`

- **URL:** `https://bomnous-grad-backend-production.up.railway.app`
- **Framework:** Python FastAPI
- **Database:** PostgreSQL on Railway (seeded with 17 North Cyprus shops, ~85 products)
- **Key endpoints:** Auth (register/login/upgrade-to-seller), products, shops, cart, wishlist, orders, search, follow, seller dashboard

### 8.2 Mobile Application — `bomnous-mobile`

- **Framework:** React Native with Expo SDK 54, TypeScript
- **Routing:** Expo Router (file-based); five bottom tabs: Home, Search, Stylist, Cart, Profile
- **Auth:** `lib/auth.ts` — hand-rolled JWT store using `useSyncExternalStore`; JWT persisted under key `bomnous.jwt` in AsyncStorage
- **API layer:** `lib/api.ts` — single module for all network calls; reads `EXPO_PUBLIC_API_URL` to switch between backends
- **AI Stylist:** `lib/stylist.ts` — Groq `llama-3.3-70b-versatile` with RAG over real product data and guardrails; assistant persona "Lyra"
- **Real-time chat:** `lib/supabase.ts` — Supabase Realtime channel; `app/chat/[sellerId].tsx`
- **Image storage:** `lib/imageUpload.ts` — Supabase Storage (avatars + products buckets)
- **i18n:** `lib/i18n.ts` + `context/I18nContext.tsx` — EN/TR bilingual support

### 8.3 Novelty Features

| Feature | Status | Notes |
|---------|--------|-------|
| AI Stylist "Lyra" — RAG over real products | **Implemented** | Groq + live catalog |
| Local North Cyprus marketplace | **Implemented** | 17 seeded NC shops |
| Seller product management dashboard | **Implemented** | CRUD + image upload |
| Follow a shop | **Implemented** | FollowContext + API |
| Buyer–seller real-time chat | **Implemented** | Supabase Realtime |
| Virtual try-on | **UI Prototype** | Screen + button wired; AI garment overlay is future work |
| 3D avatar fitting | **Planned** | Future enhancement |

### 8.4 Key Implementation Decisions

- **No Redux or global state library** — auth handled by a custom `useSyncExternalStore` store; wishlist by React Context; all other screens use local `useState` + the centralised API module.
- **Path aliases** — `@/*` maps to project root via `tsconfig.json`, enabling clean imports across the codebase.
- **Demo checkout** — payment code is `2026`; no real payment gateway is integrated.
- **Two backends** — the internship backend on Railway is read-only and untouched; all new features go to the grad backend.

---

## 9. TESTING

### 9.1 Testing Approach

Testing was conducted through **structured manual test scenarios** on physical Android devices and the Expo Go emulator. No automated Jest or pytest CI suite was configured; test coverage was verified through direct feature execution.

### 9.2 Functional Test Cases

| Test Case | Expected Result | Actual Result |
|-----------|----------------|---------------|
| Register new account | Account created, JWT returned | Pass |
| Login with valid credentials | JWT stored, home screen loads | Pass |
| Login with invalid credentials | Error message shown | Pass |
| Search for product | Matching results displayed | Pass |
| Add product to cart | Cart count updates | Pass |
| Remove product from cart | Item removed, total updates | Pass |
| Demo checkout (code: 2026) | Order created, success screen | Pass |
| Save product to wishlist | Heart toggles, persists | Pass |
| AI Stylist query (fashion) | Real product recommendation | Pass |
| AI Stylist guardrail (off-topic) | Polite refusal | Pass |
| Seller: add product with images | Product appears in catalog | Pass |
| Seller: mark order as ready | Status updates to seller dashboard | Pass |
| Follow / unfollow a shop | Follow state persists | Pass |
| Switch language EN/TR | UI re-renders in selected language | Pass |
| Real-time chat message | Message appears for both buyer and seller | Pass |

### 9.3 Known Limitations

| Limitation | Note |
|------------|------|
| No automated test suite | Manual scenarios only |
| Demo payment | Code 2026, not a real payment gateway |
| Virtual try-on AI | UI prototype only; garment overlay requires future integration |
| Railway cold start | First request after inactivity may take ~5 seconds |

---

## 10. DEPLOYMENT

| Component | Environment |
|-----------|-------------|
| Grad Backend API | Railway (FastAPI) |
| Grad Database | Railway (PostgreSQL) |
| Mobile App | Expo Go (development); production-ready via Expo build |
| Real-time Chat & Image Storage | Supabase Cloud |
| Environment config | `.env` file with `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GROQ_API_KEY`, Supabase keys |

The mobile app switches between the internship backend and grad backend via the `EXPO_PUBLIC_API_URL` environment variable, requiring only a cache-cleared restart (`npx expo start -c`).

---

## 11. FUTURE IMPROVEMENTS

1. **Real payment gateway** — iyzico or Stripe integration to replace the demo checkout code
2. **AI garment overlay (virtual try-on)** — Fashn.ai or Replicate API to composite clothing onto user-uploaded photos
3. **3D avatar fitting** — personalised avatar built from body measurements for size recommendations
4. **Push notifications** — notify buyers when a seller marks their order as ready
5. **Seller analytics dashboard** — sales charts, most-viewed products, conversion rates
6. **Image-based search** — upload a photo to find similar items in the local catalog
7. **Admin moderation panel** — approve seller registrations, flag inappropriate listings
8. **Instagram import** — allow sellers to import existing Instagram product posts into the catalog

---

## 12. CONCLUSION

Bomnous Shops delivers a centralised North Cyprus fashion marketplace that directly addresses the fragmentation problem of a market where 81% of fashion spend flows to overseas platforms despite strong local demand. The project demonstrates full-stack SDLC practice — from requirements gathering and UML design through to a deployed cloud backend and mobile application.

The implemented system covers the complete buyer journey (discover → browse → wishlist → cart → checkout → order tracking) and the complete seller journey (onboard → list products → manage orders → communicate with buyers), tied together by an AI stylist that recommends real, locally-available products through Retrieval-Augmented Generation. The bilingual interface, animated onboarding, and follow-a-shop feature address the specific needs of the North Cyprus market.

Limitations include a demo checkout (no real payment processing) and a virtual try-on feature that is prototyped in the UI but awaits AI garment overlay integration. These are identified as the primary targets for future work, along with push notifications and a seller analytics dashboard.

The project demonstrates how modern software engineering methodologies and AI technologies can create meaningful market impact for an underserved local economy.

---

## 13. REFERENCES

1. Pressman, R. S., & Maxim, B. R. (2019). *Software Engineering: A Practitioner's Approach* (9th ed.). McGraw-Hill.
2. Sommerville, I. (2016). *Software Engineering* (10th ed.). Pearson.
3. Expo Documentation. (2025). *Expo SDK 54.* https://docs.expo.dev
4. FastAPI Documentation. (2025). *FastAPI — Modern, fast web framework for building APIs.* https://fastapi.tiangolo.com
5. Groq Documentation. (2025). *Groq API Reference.* https://console.groq.com/docs
6. Supabase Documentation. (2025). *Supabase — The open source Firebase alternative.* https://supabase.com/docs
7. Statista. (2025). *E-commerce in Cyprus — Market data and forecasts.* Statista Research Department.
8. Pressman, R. (2019). *Software Engineering: A Practitioner's Approach.* McGraw-Hill.

---

## APPENDIX

### A. Demo Credentials

| Item | Value |
|------|-------|
| Checkout payment code | `2026` |
| Example seeded seller | `garderobe.lefkosa@bomnous.com` / `Bomnous2026!` |

### B. Live URLs

| Service | URL |
|---------|-----|
| Grad Backend API | https://bomnous-grad-backend-production.up.railway.app |
| Internship Frontend (reference) | https://bomnousshop.vercel.app |

### C. File Structure (Key Files)

```
app/
  (tabs)/index.tsx          ← Home feed
  (tabs)/search.tsx         ← Search + filters
  (tabs)/stylist.tsx        ← AI Stylist "Lyra"
  (tabs)/cart.tsx           ← Cart + demo checkout
  (tabs)/profile.tsx        ← Orders, become seller, language
  product/[id].tsx          ← Product detail
  product/tryon/index.tsx   ← Virtual try-on prototype
  seller/dashboard.tsx      ← Seller product & order management
  seller/[id].tsx           ← Public shop storefront
  chat/[sellerId].tsx       ← Real-time buyer–seller chat
lib/
  api.ts                    ← All API calls + env switching
  auth.ts                   ← JWT store (useSyncExternalStore)
  stylist.ts                ← Groq AI stylist with RAG
  i18n.ts                   ← EN/TR translations
  imageUpload.ts            ← Supabase Storage upload
context/
  WishlistContext.tsx       ← Shared wishlist heart state
  FollowContext.tsx         ← Seller follow state
  I18nContext.tsx           ← Language switching + re-render
```
