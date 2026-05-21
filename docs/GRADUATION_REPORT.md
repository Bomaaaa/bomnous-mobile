# SOFTWARE DEVELOPMENT PROJECT REPORT
**(SDLC-Based Graduation Project)**

**Project Title:** AI-Based Local Fashion Shop Discovery Application (Bomnous Mobile)

**Student:** Boma Beyonce Bobmanuel

**Student ID:** [Your Student ID]

**Department:** Computer Programming

**Supervisor:** Dr. Seren Başaran

**University:** Near East University

**Year:** 2026

---

## ABSTRACT

This project presents **Bomnous**, a mobile fashion marketplace application designed for **North Cyprus**. Many local sellers still promote clothing through Instagram and WhatsApp, which makes product discovery fragmented and time-consuming for buyers. Bomnous centralizes seller catalogs in one application and adds intelligent features to improve the shopping experience.

The system was developed using the **Software Development Life Cycle (SDLC)** methodology, including requirements analysis, system design, implementation, testing, and deployment. The solution follows a **three-tier architecture**: a **React Native (Expo)** mobile client, a **Python FastAPI** backend deployed on **Railway**, and a **PostgreSQL** database. Additional services include **Groq** for the AI stylist and seller listing assistant, and **Supabase** for real-time buyer–seller messaging and image storage.

Key implemented features include user authentication (JWT), product browsing and search with category filters, an **AI stylist ("Lyra")** that recommends real in-catalog products, wishlist and cart management, demo checkout and order history, seller onboarding and product management, a **local shops directory**, seller storefronts, follow-a-shop, and bilingual support (English/Turkish). A **virtual try-on** module is implemented as an interactive prototype for future AI garment overlay integration.

Testing was performed through structured manual test scenarios on physical devices and emulators. Results indicate that the application improves product discovery efficiency and provides a more organized platform for both buyers and sellers in a local marketplace context.

**Keywords:** mobile application, e-commerce, AI recommendations, local marketplace, FastAPI, React Native, North Cyprus

---

## 1. INTRODUCTION

### 1.1 Background

Digital transformation has changed how consumers shop for fashion. In North Cyprus, many small and medium fashion businesses still rely on **social media** (Instagram, WhatsApp) to display inventory, negotiate prices, and arrange pickup. Buyers must scroll multiple accounts, save screenshots, and message sellers individually. There is no single searchable catalog, no consistent filtering, and no intelligent guidance based on occasion, budget, or style.

This project addresses that gap by building a **dedicated mobile marketplace** where local sellers can list products and buyers can search, save favourites, chat with sellers, and receive AI-assisted outfit suggestions tied to **real products in the database** (retrieval-augmented recommendations, not invented items).

The project is **full-stack**: both the mobile application and a separate **graduation backend** contribute to the final deliverable.

### 1.2 Problem Statement

Current problems in the local fashion retail channel include:

- Product listings are **scattered** across social platforms
- **No centralized catalog** with consistent categories, prices, and images
- **Inefficient search** and comparison across sellers
- **Slow communication** (WhatsApp) without in-app context
- **No intelligent assistant** to narrow choices by occasion, budget, or style
- Sellers lack a simple **inventory management** channel linked to the same catalog buyers see

### 1.3 Project Objectives

1. Develop a **cross-platform mobile application** for discovering local fashion products
2. Provide **AI-based clothing recommendations** using live catalog data (Groq API + product tagging)
3. Enable **sellers** to register, create a shop, and manage product listings (including AI-assisted descriptions)
4. Support **buyer–seller interaction** through in-app messaging (Supabase Realtime)
5. Implement core e-commerce flows: **wishlist, cart, checkout (demo), and order tracking**
6. Promote **local marketplace identity** via shop directory, storefront pages, and follow-a-shop
7. Apply **SDLC phases** with documentation, diagrams, testing, and cloud deployment

### 1.4 Scope

**In scope:** Buyer/seller roles, JWT auth, catalog/search, AI Stylist, cart/wishlist/demo checkout, seller dashboard, shops directory, follow shop, chat (Supabase), EN/TR i18n, onboarding, virtual try-on UI prototype.

**Out of scope / future:** Real payment gateway, production virtual try-on (Fashn.ai/Replicate), 3D avatar fitting, full admin panel, automated CI test suite.

---

## 2. SOFTWARE DEVELOPMENT LIFE CYCLE (SDLC)

This project follows the **Waterfall SDLC model** with **iterative refinement** during implementation.

| Phase | Activities |
|--------|----------|
| Requirements | Problem definition, buyer/seller user stories |
| Design | Architecture, API contract, UML, ER model |
| Implementation | Expo mobile app, FastAPI backend, Supabase |
| Testing | Manual functional testing, API smoke tests |
| Deployment | Railway (API + PostgreSQL), Expo distribution |
| Maintenance | Bug fixes, documentation, planned enhancements |

---

## 3. PROJECT PLANNING

### 3.1 Gantt Chart (10 weeks — adjust to your timeline)

| Task | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 | W9 | W10 |
|------|----|----|----|----|----|----|----|----|----|-----|
| Requirements | █ | | | | | | | | | |
| System design | | █ | █ | | | | | | | |
| Database/API | | | █ | | | | | | | |
| Mobile UI | | | | █ | █ | | | | | |
| Backend | | | | █ | █ | █ | | | | |
| AI + cart/chat | | | | | | █ | █ | | | |
| Testing | | | | | | | | █ | █ | |
| Report/deploy | | | | | | | | | | █ |

### 3.2 PERT Critical Path

A → B (Design) → C (DB/API) → D (Mobile) + E (Backend) → F (Integration) → G (Testing) → H (Deployment)

---

## 4. SYSTEM REQUIREMENTS

### 4.1 Functional Requirements (implemented)

| ID | Requirement | Status |
|----|-------------|--------|
| FR1 | Register / login (JWT) | Done |
| FR2 | Browse Home with categories | Done |
| FR3 | Search products | Done |
| FR4 | AI search intent (Groq) | Done |
| FR5 | Product detail, cart, wishlist | Done |
| FR6 | Demo checkout + orders on Profile | Done |
| FR7 | Cancel pending orders | Done* |
| FR8 | AI Stylist with guardrails + real products | Done |
| FR9 | Shop directory + storefronts | Done |
| FR10 | Follow shop + message seller | Done* |
| FR11 | Seller upgrade + onboarding | Done |
| FR12 | Seller product CRUD + AI add-product | Done |
| FR13 | Seller orders + mark ready | Done |
| FR14 | EN/TR language | Done |
| FR15 | Onboarding + loading screen | Done |
| FR16 | Virtual try-on prototype | Prototype |

\*Requires latest backend deployed to Railway.

### 4.2 Non-Functional Requirements

| Category | Description | Approach |
|----------|-------------|----------|
| Performance | Screens load ~2s on Wi‑Fi | Pagination, CDN image URLs |
| Security | JWT on protected routes | Bearer token in AsyncStorage |
| Usability | Dark UI, tab navigation | Expo Router, purple accent #7C3AED |
| Scalability | Cloud backend + DB | Railway + PostgreSQL |
| Maintainability | Central API module | `lib/api.ts`, `docs/` |

---

## 5. SYSTEM DESIGN

### 5.1 Architecture

```
Mobile (React Native + Expo SDK 54)
        │ HTTPS + JWT
        ▼
FastAPI on Railway
        │ SQL
        ▼
PostgreSQL (Railway)
     ┌──────┴──────┐
  Groq API    Supabase (chat + storage)
```

### 5.2 Technology Stack (actual)

| Layer | Technology |
|-------|------------|
| Mobile | React Native, Expo SDK 54, TypeScript, Expo Router |
| Backend | Python 3, FastAPI |
| Database | PostgreSQL (Railway) |
| AI | Groq — llama-3.3-70b-versatile (stylist) |
| Chat/Files | Supabase Realtime + Storage |
| Deploy | Railway; Expo for mobile |

---

## 6. UML DIAGRAMS (summary)

**Actors:** Guest, Buyer, Seller, AI (Groq), Supabase

**Buyer use cases:** Browse, search, stylist, cart, checkout, wishlist, follow shop, chat, try-on prototype.

**Seller use cases:** Onboarding, add/edit products, dashboard, orders, mark ready.

**Sequence (search):** User → App → API → DB → results → display.

**Classes:** User, Shop, Product, CartItem, WishlistItem, Order, OrderItem, ShopFollow, Message.

---

## 7. DATABASE DESIGN

**Main tables:** users, shops, products, cart_items, wishlist_items, orders, order_items, shop_follows.

**Relationships:** Shop 1—M Product; User M—M Product (cart/wishlist); User 1—M Order.

**Supabase (separate):** messages table for buyer–seller chat.

---

## 8. IMPLEMENTATION

### 8.1 Backend (`bomnous-grad-backend`)

- URL: `https://bomnous-grad-backend-production.up.railway.app`
- Auth, products, shops, cart, wishlist, orders, search, follow, seller orders
- Seed script: 17 NC shops, ~85 products (`seed_bomnous.py`)

### 8.2 Mobile (`bomnous-mobile`)

- Tabs: Home, Search, Stylist, Cart, Profile
- AI Stylist "Lyra" with RAG + `[PRODUCT:id]` tags
- Demo checkout code: **2026**

### 8.3 Novelty Features

| Feature | Status |
|---------|--------|
| AI Stylist (real-product RAG) | Implemented |
| Local NC marketplace | Implemented |
| Seller AI listing assistant | Implemented |
| Virtual try-on | UI prototype |
| Avatar fitting | Planned |

---

## 9. TESTING

Manual testing on Expo Go (physical device recommended). Sample cases: register, login, search, cart, checkout 2026, wishlist, stylist guardrails, seller publish, shop browse.

| Limitation | Note |
|------------|------|
| No automated Jest/pytest CI | Manual scenarios only |
| Demo payment | Code 2026, not real gateway |
| Railway deploy delay | Some endpoints pending redeploy |

---

## 10. DEPLOYMENT

| Component | Environment |
|-----------|-------------|
| Grad API | Railway |
| Grad DB | Railway PostgreSQL |
| Mobile | Expo; `EXPO_PUBLIC_API_URL` → grad backend |
| Supabase | Cloud project for chat/uploads |

---

## 11. FUTURE IMPROVEMENTS

1. Real payment (iyzico / Stripe)
2. Virtual try-on (Fashn.ai / Replicate)
3. 3D avatar fitting
4. Push notifications
5. Seller analytics
6. Image-based search
7. Admin moderation panel

---

## 12. CONCLUSION

Bomnous delivers a centralized North Cyprus fashion marketplace with AI-assisted discovery, seller tools, and core e-commerce flows. The project demonstrates SDLC practice, three-tier architecture, and integration of modern cloud and AI services. Limitations include demo checkout and prototype try-on; future work should add payments and full garment overlay AI.

---

## 13. REFERENCES

- Pressman, R. S., & Maxim, B. R. (2019). *Software Engineering: A Practitioner's Approach*. McGraw-Hill.
- Sommerville, I. (2016). *Software Engineering*. Pearson.
- Expo Documentation: https://docs.expo.dev
- FastAPI Documentation: https://fastapi.tiangolo.com
- Groq Documentation: https://console.groq.com/docs
- Supabase Documentation: https://supabase.com/docs

---

## APPENDIX — Demo credentials

- **Checkout payment code:** `2026`
- **Seeded seller example:** `garderobe.lefkosa@bomnous.com` / `Bomnous2026!`
