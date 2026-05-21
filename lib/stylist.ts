import type { Product } from '@/lib/api';

const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

export type StylistTurn = { role: 'user' | 'assistant'; content: string };

export type StylistResponse = {
  text: string;
  productIds: number[];
  isScripted: boolean;
};

// --------------------------------------------------------------------------
// User memory context — personalises Lyra based on purchase + wishlist history
// --------------------------------------------------------------------------

export type UserStylistContext = {
  recentItems: Array<{ name: string; category?: string | null; price: number }>;
  wishlistItems: Array<{ name: string; category?: string | null }>;
  preferredCategories: string[];
  priceRange?: { min: number; max: number } | null;
};

function buildUserContextSection(ctx: UserStylistContext): string {
  const lines: string[] = [];

  if (ctx.recentItems.length > 0) {
    const items = ctx.recentItems
      .slice(0, 5)
      .map((i) => `"${i.name}"${i.category ? ` (${i.category})` : ''} @ ₺${i.price}`)
      .join(', ');
    lines.push(`RECENT PURCHASES: ${items}`);
  }

  if (ctx.wishlistItems.length > 0) {
    const items = ctx.wishlistItems
      .slice(0, 5)
      .map((i) => `"${i.name}"${i.category ? ` (${i.category})` : ''}`)
      .join(', ');
    lines.push(`WISHLIST SAVED: ${items}`);
  }

  if (ctx.preferredCategories.length > 0) {
    lines.push(`STYLE PREFERENCES: gravitates toward ${ctx.preferredCategories.join(', ')}`);
  }

  if (ctx.priceRange) {
    lines.push(`TYPICAL BUDGET: ₺${ctx.priceRange.min}–₺${ctx.priceRange.max} based on past orders`);
  }

  if (lines.length === 0) return '';

  const firstItem = ctx.recentItems[0]?.name ?? ctx.wishlistItems[0]?.name ?? 'their recent picks';
  const cat = ctx.preferredCategories[0] ?? 'fashion';

  return `
PERSONAL MEMORY — use this to speak naturally about the user's taste. Don't list it robotically; weave it in.
${lines.join('\n')}
Reference style examples: "Since you loved ${firstItem} recently…", "Given your usual ₺${ctx.priceRange?.min ?? ''}–₺${ctx.priceRange?.max ?? ''} range…", "You've been into ${cat} lately, so…"
`;
}

// --------------------------------------------------------------------------
// System prompt — enforces interview flow + product ID tagging
// --------------------------------------------------------------------------

const OFF_TOPIC_REPLY =
  "Sorry, I can't give a response to that. I'm only here to help you style your perfect look at Bomnous.";

const IDENTITY_REPLY =
  "I am the Bomnous AI Stylist, your personal world-class fashion consultant. I am here to help you discover unique pieces and style the perfect look.";

export function isIdentityQuestion(text: string): boolean {
  const t = text.trim().toLowerCase();
  return /\b(who are you|what are you|your name|tell me about yourself|what('?s| is) your name)\b/i.test(t);
}

export function identityStylistReply(): StylistResponse {
  return { text: IDENTITY_REPLY, productIds: [], isScripted: true };
}

export function buildStylistSystemPrompt(
  catalogJson: string,
  userCtx?: UserStylistContext | null,
  userName?: string | null,
): string {
  const userSection = userCtx ? buildUserContextSection(userCtx) : '';
  const nameSection = userName ? `USER NAME: ${userName} — greet them warmly by first name.` : '';
  return `You are the Bomnous AI Stylist, a world-class fashion consultant for North Cyprus. In conversation you may call yourself "Lyra" if the user asks. Friendly Gen Z energy (light emojis ✨👗), but polished enough for any age. Keep every reply SHORT (2-4 sentences max). No walls of text.
${nameSection}
${userSection}
CRITICAL RULES:
• If asked "who are you" or "what are you", reply EXACTLY: "${IDENTITY_REPLY}"
• ONLY fashion, clothing, style, and Bomnous products.
• NON-FASHION topics (math, politics, coding, homework, general chat): reply with EXACTLY this text and nothing else:
"${OFF_TOPIC_REPLY}"
• When recommending a catalog product, tag it [PRODUCT:id] (e.g. "Love [PRODUCT:7] for this vibe").
• Never invent products — only IDs from the catalog below.

INTERVIEW (3 steps before picks):
1. OCCASION — event or vibe
2. BUDGET — Turkish Lira (₺) or US Dollars ($). Accept both currencies. If given in $, respond with both: "That's roughly ₺X — great range!" then proceed. (if you already know their budget from PERSONAL MEMORY, confirm it rather than asking again)
3. STYLE — colours / aesthetic

After all 3, give 3-5 picks with [PRODUCT:id] + one short line each.

Quick prompts (e.g. graduation): acknowledge, then ask budget next.

CATALOG:
${catalogJson}`;
}

/** Client-side guard when the model slips off-topic. */
export function isOffTopicUserMessage(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return false;
  const fashionHints =
    /\b(outfit|dress|style|fashion|wear|shoe|bag|jewel|wedding|graduat|beach|work|casual|trend|look|fit|colour|color|budget|occasion|bomnous|shop|closet|wardrobe)\b/i;
  if (fashionHints.test(t)) return false;
  const offTopic =
    /\b(homework|math|python|javascript|code|politic|election|recipe|cook|weather forecast|stock|crypto|essay|translate|joke|movie review)\b/i;
  return offTopic.test(t);
}

export function offTopicStylistReply(): StylistResponse {
  return { text: OFF_TOPIC_REPLY, productIds: [], isScripted: true };
}

// --------------------------------------------------------------------------
// Catalog builder
// --------------------------------------------------------------------------

export function buildStylistCatalogJson(products: Product[]): string {
  const slim = products.slice(0, 80).map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    category: p.category ?? null,
    color: p.color ?? null,
    description: (p.description ?? '').toString().slice(0, 180),
  }));
  return JSON.stringify(slim);
}

// --------------------------------------------------------------------------
// Product ID parsing
// --------------------------------------------------------------------------

export function parseProductIds(text: string): number[] {
  const matches = [...text.matchAll(/\[PRODUCT:(\d+)\]/g)];
  const ids = new Set<number>(matches.map((m) => Number(m[1])));
  return [...ids];
}

export function stripProductTags(text: string): string {
  return text.replace(/\[PRODUCT:\d+\]/g, '').replace(/[ \t]{2,}/g, ' ').trim();
}

// --------------------------------------------------------------------------
// 429 scripted fallback
// --------------------------------------------------------------------------

function buildScriptedFallback(products: Product[]): StylistResponse {
  const picks = products.filter((p) => p.price != null).slice(0, 5);
  const productIds = picks.map((p) => Number(p.id));
  const taggedNames = picks.map((p) => `[PRODUCT:${p.id}]`).join(', ');
  return {
    text: `Our stylist is in high demand right now, but here are some of our top picks that our community loves: ${taggedNames}. I'll be back at full capacity shortly — feel free to explore these while you wait! ✨`,
    productIds,
    isScripted: true,
  };
}

// --------------------------------------------------------------------------
// Main send function
// --------------------------------------------------------------------------

export async function sendStylistMessage(
  history: StylistTurn[],
  products: Product[],
  userCtx?: UserStylistContext | null,
  userName?: string | null,
): Promise<StylistResponse> {
  const lastUser = [...history].reverse().find((m) => m.role === 'user');
  if (lastUser && isIdentityQuestion(lastUser.content)) {
    return identityStylistReply();
  }
  if (lastUser && isOffTopicUserMessage(lastUser.content)) {
    return offTopicStylistReply();
  }

  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY?.trim() ?? '';
  if (!apiKey) {
    throw new Error(
      'EXPO_PUBLIC_GROQ_API_KEY is not set. Add it to .env and restart with: npx expo start -c',
    );
  }

  const catalog = buildStylistCatalogJson(products);
  const systemPrompt = buildStylistSystemPrompt(catalog, userCtx, userName);

  // Strip leading assistant messages (Groq requires user first)
  let seq = [...history];
  while (seq.length > 0 && seq[0].role === 'assistant') seq = seq.slice(1);

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...seq.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
  ];

  let res: Response;
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: GROQ_MODEL, max_tokens: 1024, messages }),
    });
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Network error');
  }

  // 429 rate-limit: serve scripted fallback
  if (res.status === 429) {
    return buildScriptedFallback(products);
  }

  const raw = await res.text();
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const errMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'object' &&
      (parsed as { error: { message?: string } }).error?.message
        ? String((parsed as { error: { message: string } }).error.message)
        : `Groq request failed (${res.status})`;
    throw new Error(errMsg);
  }

  const choices =
    parsed &&
    typeof parsed === 'object' &&
    'choices' in parsed &&
    Array.isArray((parsed as { choices: unknown[] }).choices)
      ? (parsed as { choices: { message?: { content?: string } }[] }).choices
      : [];

  const rawContent = choices[0]?.message?.content ?? '';
  const content = typeof rawContent === 'string' && rawContent.trim() ? rawContent.trim() : '(No reply returned.)';

  const productIds = parseProductIds(content);
  let text = stripProductTags(content);
  if (text.includes(OFF_TOPIC_REPLY) || isOffTopicUserMessage(lastUser?.content ?? '')) {
    return offTopicStylistReply();
  }

  return { text, productIds, isScripted: false };
}

// --------------------------------------------------------------------------
// AI Smart Search — lightweight intent extraction
// --------------------------------------------------------------------------

const SEARCH_MODEL = 'llama-3.1-8b-instant';

export async function interpretSearchQuery(query: string): Promise<string> {
  if (query.trim().split(/\s+/).length < 3) return query;

  const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY?.trim() ?? '';
  if (!apiKey) return query;

  try {
    const res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: SEARCH_MODEL,
        max_tokens: 40,
        messages: [
          {
            role: 'system',
            content:
              'You are a fashion search assistant. Extract the key fashion keywords from the user query. Return ONLY a short keyword string, no explanation, no punctuation. Examples: "blue dress for a wedding" → "blue dress wedding", "something warm and cozy for winter" → "warm winter coat", "outfit for beach vacation" → "beach outfit summer".',
          },
          { role: 'user', content: query },
        ],
      }),
    });

    if (!res.ok) return query;

    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const extracted = data.choices?.[0]?.message?.content?.trim();
    return extracted && extracted.length > 0 ? extracted : query;
  } catch {
    return query;
  }
}

/** @deprecated Use sendStylistMessage */
export const STYLIST_SYSTEM = buildStylistSystemPrompt('[]');
