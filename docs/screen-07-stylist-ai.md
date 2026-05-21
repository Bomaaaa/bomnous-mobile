# Screen 7 — AI Stylist

> **Living doc** — Update when `app/(tabs)/stylist.tsx` changes. [PROJECT_BUILD_DIARY.md](./PROJECT_BUILD_DIARY.md)  
> **Status:** Built (needs API key) | **Source:** `app/(tabs)/stylist.tsx` | **Last verified:** 15 May 2026

**File:** `app/(tabs)/stylist.tsx`  
**Tab:** Stylist (sparkles icon)  
**Web reference:** AI Stylist on [bomnousshop.vercel.app](https://bomnousshop.vercel.app)

---

## Purpose (project differentiation)

This is Bomnous’s **intelligent discovery** feature. Instead of scrolling endlessly, the user describes occasion, style, or budget — and the app recommends **real products from the live North Cyprus catalogue**. It addresses the thesis problem: fragmented Instagram shopping → **guided, local, AI-assisted** discovery.

---

## What the user sees

- Title “AI Stylist” + count of pieces in catalog.  
- Chat thread:  
  - **AI** (left, dark bubble) — opening message on load.  
  - **User** (right, purple bubble).  
- **Typing indicator** while waiting.  
- Text input + purple **send** button.  
- If API key missing: clear message to set `EXPO_PUBLIC_CLAUDE_API_KEY`.

---

## How it works

1. On load: `api.getProducts()` → build JSON slice (up to ~80 products: id, name, price, category, description snippet).  
2. Each user message → `POST https://api.anthropic.com/v1/messages` with:  
   - **Model:** `claude-sonnet-4-20250514`  
   - **System prompt:** fashion-only; must recommend catalog items; refuse off-topic.  
   - **Catalog JSON** appended to system context.  
   - **Conversation history** (user/assistant turns).  
3. Opening assistant messages stripped before API (Anthropic requires first turn from user).  
4. Response text shown in new assistant bubble.

**Important:** Claude is called **from the client** via env key — acceptable for prototype; production should use a **backend proxy** to hide keys.

---

## API / services

| Piece | Source |
|-------|--------|
| Catalog | `GET /api/products/` (Railway) |
| Chat intelligence | Anthropic Messages API |
| Env | `EXPO_PUBLIC_CLAUDE_API_KEY` |

---

## Key technical decisions

| Decision | Why |
|----------|-----|
| Catalog in every request | Recommendations stay grounded in real stock. |
| Strict system prompt | Prevents off-brand answers; demo-safe. |
| Chat UI not single-shot | Natural stylist conversation. |
| Fashion-only guardrails | Matches product vision & safety story for jury. |

---

## Defence talking points

- “We don’t hallucinate random brands — we pass the **actual Bomnous JSON catalog**.”  
- “Stylist only discusses **fashion**; aligns with marketplace scope.”  
- “Same inventory as Home — one backend truth.”

---

## Defence demo (1 minute)

Stylist tab → “I need something for a wedding in Girne, budget ₺2000” → show recommendations referencing real items → ask off-topic question → show refusal.

---

## Built vs planned

| Item | Status |
|------|--------|
| Chat + catalog grounding | **Built** |
| Tap product name → open detail | Planned (parse IDs from reply) |
| Backend proxy for API key | **Recommended for production** |
| User style profile memory | Planned |
| Image-based “find similar” | Planned |

---

## Related docs

- [screen-01-home-feed.md](./screen-01-home-feed.md)  
- [screen-00-architecture.md](./screen-00-architecture.md)
