/**
 * lib/api.ts
 * -----------------------------------------------------------------------------
 * This file is the single "phone line" between the mobile app and our existing
 * Bomnous Shops backend. Default: internship production on Railway.
 * Override with EXPO_PUBLIC_API_URL in .env for your grad/staging fork.
 *
 * Why this file exists at all:
 *   Every screen in the app (Home, Search, Cart, etc.) needs to ask the server
 *   for the same kinds of things — products, the user's cart, login, etc.
 *   Instead of copy-pasting `fetch(...)` calls into every screen (which is
 *   error-prone and hard to maintain), we centralise all of them here.
 *   Every screen imports this file and calls neat functions like
 *   `api.getProducts()` or `api.login(email, password)`.
 *
 * Why we keep it backend-agnostic in its types:
 *   We don't fully control the shape of the FastAPI responses (and they may
 *   evolve). The types below are written to be permissive so the app does not
 *   crash if a field is missing or named slightly differently.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/** Internship / live production API — do not change for deployed web app. */
export const PRODUCTION_API_URL =
  'https://bomnous-shops-ecommerce-backend-production.up.railway.app';

function normalizeApiBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function resolveApiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return normalizeApiBaseUrl(fromEnv);
  return PRODUCTION_API_URL;
}

/**
 * Active API root. Set `EXPO_PUBLIC_API_URL` in `.env` to your grad/staging
 * fork (local or second Railway). Omit it to use production (internship live).
 */
export const API_BASE_URL = resolveApiBaseUrl();

/** `production` = internship live URL; `custom` = EXPO_PUBLIC_API_URL is set. */
export const API_ENV: 'production' | 'custom' =
  API_BASE_URL === normalizeApiBaseUrl(PRODUCTION_API_URL) ? 'production' : 'custom';

if (__DEV__) {
  // eslint-disable-next-line no-console
  console.log(`[Bomnous] API ${API_ENV}: ${API_BASE_URL}`);
}

// AsyncStorage is the phone's on-device key-value storage. We save the user's
// login token here under a clearly named key so it survives app restarts.
export const TOKEN_STORAGE_KEY = 'bomnous.jwt';

// -----------------------------------------------------------------------------
// TYPES — the "shape" of data we expect from the backend.
// These describe to TypeScript what a Product, User, etc. look like so the
// editor can catch typos and missing fields before the app even runs.
// -----------------------------------------------------------------------------

export type Product = {
  id: number | string;
  name: string;
  price: number;
  description?: string;
  category?: string | null;
  brand?: string | null;
  // The backend can describe a product's picture in a few different ways. We
  // accept all of them and pick whichever one is present (see getProductImage).
  image_url?: string | null;
  image?: string | null;
  images?: string[] | null;
  shop_name?: string | null;
  shop_id?: number | string | null;
  stock?: number;
  size?: string | null;
  color?: string | null;
  seller_id?: number | string | null;
  created_at?: string;
  // The "index signature" below lets the type tolerate extra unknown fields
  // (like new ones added on the server later) without failing.
  [key: string]: unknown;
};

export type User = {
  id: number | string;
  // The backend identifies a user primarily by `username`. `email` is the
  // login key, while `username` is what we DISPLAY across the app.
  username?: string;
  email: string;
  // Roles control who can do what on the marketplace. The mobile app is
  // buyer-facing, but the type stays open in case we ever read a user
  // record that came from the seller side of the platform.
  role?: 'buyer' | 'seller' | 'admin' | string;
  full_name?: string;
  name?: string;
  phone?: string | null;
  city?: string | null;
  bio?: string | null;
  profile_picture?: string | null;
  [key: string]: unknown;
};

export type Shop = {
  id: number;
  name: string;
  location: string;
  owner_id?: number | null;
  description?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  categories?: string[] | null;
  [key: string]: unknown;
};

export type ProfileUpdatePayload = {
  full_name?: string | null;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  bio?: string | null;
  profile_picture?: string | null;
};

export type ShopCreatePayload = {
  name: string;
  location: string;
  description?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  categories?: string[] | null;
};

export type ShopUpdatePayload = Partial<ShopCreatePayload>;

// What the backend hands back when a user logs in or registers successfully.
// The access_token is the "ID card" we attach to future protected requests.
export type AuthResponse = {
  access_token: string;
  token_type?: string;
  user?: User;
};

export type CartItem = {
  id: number | string;
  product_id: number | string;
  quantity: number;
  product?: Product;
  [key: string]: unknown;
};

export type WishlistItem = {
  id: number | string;
  product_id: number | string;
  product?: Product;
  [key: string]: unknown;
};

export type OrderItem = {
  id: number | string;
  product_id: number | string;
  quantity: number;
  price: number;
  product?: Product;
  [key: string]: unknown;
};

export type Order = {
  id: number | string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | string;
  total?: number;
  created_at?: string;
  items?: OrderItem[];
  [key: string]: unknown;
};

// -----------------------------------------------------------------------------
// TOKEN CACHE
// -----------------------------------------------------------------------------
// The JWT is a small text string that proves "yes, this user is logged in".
// Reading from AsyncStorage is a tiny bit slow because it touches the phone's
// disk. So the first time we read it, we remember it in a normal variable
// (memory). After that, every API call can read it instantly without going
// back to disk. This is a common technique called "memoisation".
// -----------------------------------------------------------------------------

let cachedToken: string | null = null;
let tokenHydrated = false; // "Have we ever loaded from disk yet?"

// Global 401/403 handler — registered by the root layout so any protected call
// that returns "unauthorized" immediately clears the session and sends the user
// back to the login screen without each screen having to handle it.
let _onUnauthorized: (() => void) | null = null;
export function setOnUnauthorized(handler: (() => void) | null): void {
  _onUnauthorized = handler;
}

/**
 * Returns the user's saved login token, or null if they are signed out.
 * Used internally before any request that needs authentication.
 */
export async function getAuthToken(): Promise<string | null> {
  if (tokenHydrated) return cachedToken;
  try {
    const stored = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    cachedToken = stored;
  } catch {
    // If reading from storage fails for any reason, we just behave as
    // "signed out" rather than crash the app.
    cachedToken = null;
  }
  tokenHydrated = true;
  return cachedToken;
}

/**
 * Saves (or clears) the login token. Called from the login screen after a
 * successful sign-in, and from the logout flow.
 */
export async function setAuthToken(token: string | null): Promise<void> {
  cachedToken = token;
  tokenHydrated = true;
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Even if writing to disk fails, the in-memory copy still lets the user
    // continue using this session — we just won't remember them next launch.
  }
}

// -----------------------------------------------------------------------------
// ERROR TYPE
// -----------------------------------------------------------------------------
// A custom error class so the UI can tell apart "the server said no" (e.g.
// wrong password) from a generic JavaScript crash. It carries the HTTP status
// code and the server's response body so screens can show useful messages.
// -----------------------------------------------------------------------------

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** Human-readable message from FastAPI `detail` (string, array, or object). */
export function formatApiDetail(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object' || !('detail' in body)) return fallback;
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && 'msg' in item) return String((item as { msg: unknown }).msg);
      return JSON.stringify(item);
    });
    return parts.filter(Boolean).join('\n') || fallback;
  }
  if (detail && typeof detail === 'object' && 'msg' in detail) {
    return String((detail as { msg: unknown }).msg);
  }
  return fallback;
}

// -----------------------------------------------------------------------------
// CORE REQUEST WRAPPER
// -----------------------------------------------------------------------------
// Every endpoint below ultimately goes through this single function. Putting
// all the boilerplate (URL building, headers, JSON parsing, error handling)
// in ONE place means:
//   1. Every call has the same behaviour (consistency).
//   2. If we ever need to change something — e.g. add a request log, or swap
//      out fetch for axios — we only edit one place.
// -----------------------------------------------------------------------------

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  // If true, attach the user's login token to this request.
  auth?: boolean;
  // Query string parameters appended to the URL (?key=value).
  query?: Record<string, string | number | boolean | undefined | null>;
  // Lets the caller cancel an in-flight request (used when the user navigates
  // away from a screen before its data finishes loading).
  signal?: AbortSignal;
};

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false, query, signal } = opts;

  // Build the full URL. Callers pass relative paths like "/api/products/".
  const url = new URL(path.startsWith('http') ? path : `${API_BASE_URL}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      // Skip undefined/null/empty values so they don't pollute the URL.
      if (v === undefined || v === null || v === '') continue;
      url.searchParams.set(k, String(v));
    }
  }

  // Build the headers. We always accept JSON; we send JSON only if we
  // actually have a body to send; we attach the auth token only when needed.
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  // Actually make the network call. If the phone has no internet, `fetch`
  // throws — we catch that and wrap it in our ApiError shape so the UI only
  // ever has to handle one error type.
  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? err.message : 'Network error',
      0,
      null,
    );
  }

  // Try to parse the response as JSON. We use .text() first because some
  // endpoints return empty bodies (e.g. 204 No Content), and JSON.parse('')
  // would otherwise throw.
  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  // If the server returned an error status (4xx / 5xx), throw an ApiError
  // with the most helpful message we can extract. FastAPI usually puts the
  // human-readable reason in a "detail" field.
  if (!response.ok) {
    const message = formatApiDetail(parsed, `Request failed (${response.status})`);
    // Only 401 = invalid/expired token. 403 = forbidden (e.g. seller checkout) — do not log out.
    if (response.status === 401) {
      _onUnauthorized?.();
    }
    throw new ApiError(message, response.status, parsed);
  }

  return parsed as T;
}

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------

/**
 * Image URLs from the backend can come in different forms:
 *   - Full URL:       https://example.com/photo.jpg   → use as-is
 *   - Protocol-less:  //example.com/photo.jpg         → add https:
 *   - Relative path:  /uploads/photo.jpg              → prepend backend URL
 *
 * React Native's <Image /> component needs a full, absolute URL — this
 * function makes sure every product image ends up in that form.
 */
export function resolveImageUrl(raw?: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('/')) return `${API_BASE_URL}${raw}`;
  return `${API_BASE_URL}/${raw}`;
}

/**
 * Given a product, return the best image we can find. The backend may store
 * it under any of three keys — we try them in order of preference.
 */
export function getProductImage(p: Product): string | null {
  if (p.image_url) return resolveImageUrl(p.image_url);
  if (p.image) return resolveImageUrl(p.image);
  if (p.images && p.images.length > 0) return resolveImageUrl(p.images[0]);
  return null;
}

/**
 * Some backends return a list as a bare array; others wrap it in something
 * like `{ items: [...], total: 42 }`. This helper unifies both so the rest of
 * the app only ever sees a plain array.
 */
function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const candidates = ['items', 'results', 'data', 'products'] as const;
    for (const key of candidates) {
      const value = (data as Record<string, unknown>)[key];
      if (Array.isArray(value)) return value as T[];
    }
  }
  return [];
}

// -----------------------------------------------------------------------------
// PUBLIC API
// -----------------------------------------------------------------------------
// Everything below is what screens actually use. The naming follows what each
// endpoint does in plain English: getProducts, login, addToCart, etc.
// -----------------------------------------------------------------------------

export const api = {
  // --- Products ------------------------------------------------------------

  /** Fetches every product from the marketplace (for the Home feed). */
  async getProducts(signal?: AbortSignal): Promise<Product[]> {
    const data = await request<unknown>('/api/products/', { signal });
    return unwrapList<Product>(data);
  },

  /** Fetches one product by its ID (used by the Product detail screen). */
  async getProduct(id: number | string, signal?: AbortSignal): Promise<Product> {
    return request<Product>(`/api/products/${id}`, { signal });
  },

  /**
   * Server-side search (`?q=...`). Optional `category` is forwarded when the
   * user picks a filter chip (same query params the web shop uses).
   */
  async searchProducts(
    q: string,
    opts?: { signal?: AbortSignal; category?: string },
  ): Promise<Product[]> {
    const { signal, category } = opts ?? {};
    const data = await request<unknown>('/api/products/search', {
      query: {
        q: q.trim() || undefined,
        ...(category ? { category } : {}),
      },
      signal,
    });
    return unwrapList<Product>(data);
  },

  // --- Auth ----------------------------------------------------------------

  /**
   * Creates a new user account.
   *
   * The FastAPI backend expects this EXACT shape:
   *   { "username": "...", "email": "...", "password": "...", "role": "buyer" }
   *
   * We mirror that contract here 1:1 — no transformation, no extra fields.
   * The mobile app passes `role: 'buyer'` because this client is for
   * shoppers; sellers register through the web admin panel.
   */
  async register(payload: {
    username: string;
    email: string;
    password: string;
    role: 'buyer' | 'seller';
  }): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
    });
  },

  /**
   * Signs an existing user in. On success the caller should pass the returned
   * token to `setAuthToken()` so future protected requests are authenticated.
   */
  async login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  /** Current user profile (requires `Authorization: Bearer …`). */
  async getMyProfile(signal?: AbortSignal): Promise<User> {
    return request<User>('/users/profile', { auth: true, signal });
  },

  /** Current user — preferred mobile path; falls back to `/users/profile` if missing. */
  async getCurrentUser(signal?: AbortSignal): Promise<User> {
    try {
      return await request<User>('/api/users/me', { auth: true, signal });
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 422)) {
        return request<User>('/users/profile', { auth: true, signal });
      }
      throw e;
    }
  },

  async getUser(userId: number | string, signal?: AbortSignal): Promise<User> {
    return request<User>(`/users/${userId}`, { auth: true, signal });
  },

  /** Seller's shop; `null` when the seller has not completed onboarding yet. */
  async getMyShop(signal?: AbortSignal): Promise<Shop | null> {
    try {
      return await request<Shop>('/shops/my', { auth: true, signal });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },

  async createShop(body: ShopCreatePayload, signal?: AbortSignal): Promise<Shop> {
    const paths = ['/shops/', '/shops/create'] as const;
    let lastError: unknown;
    for (const path of paths) {
      try {
        return await request<Shop>(path, {
          method: 'POST',
          auth: true,
          body,
          signal,
        });
      } catch (e) {
        lastError = e;
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    throw lastError;
  },

  async updateShop(
    shopId: number,
    body: ShopUpdatePayload,
    signal?: AbortSignal,
  ): Promise<Shop> {
    return request<Shop>(`/shops/${shopId}`, {
      method: 'PUT',
      auth: true,
      body,
      signal,
    });
  },

  async updateMyProfile(body: ProfileUpdatePayload, signal?: AbortSignal): Promise<User> {
    return request<User>('/users/profile', {
      method: 'PUT',
      auth: true,
      body,
      signal,
    });
  },

  async getMyProducts(signal?: AbortSignal): Promise<Product[]> {
    const data = await request<unknown>('/api/products/my-products', {
      auth: true,
      signal,
    });
    return unwrapList<Product>(data);
  },

  async createProduct(
    body: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<Product> {
    return request<Product>('/api/products/', {
      method: 'POST',
      auth: true,
      body,
      signal,
    });
  },

  async updateProduct(
    id: number | string,
    body: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<Product> {
    return request<Product>(`/api/products/${id}`, {
      method: 'PUT',
      auth: true,
      body,
      signal,
    });
  },

  async deleteProduct(id: number | string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(`/api/products/${id}`, {
      method: 'DELETE',
      auth: true,
      signal,
    });
  },

  async upgradeToSeller(signal?: AbortSignal): Promise<{ message: string; role: string }> {
    return request<{ message: string; role: string }>('/auth/upgrade-to-seller', {
      method: 'PUT',
      auth: true,
      signal,
    });
  },

  /** Alias for removeWishlistItem */
  async removeFromWishlist(wishlistItemId: number | string): Promise<void> {
    await request<unknown>(`/api/wishlist/${wishlistItemId}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  /** Alias for removeCartItem */
  async removeFromCart(cartItemId: number | string): Promise<void> {
    await request<unknown>(`/api/cart/${cartItemId}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  // --- Cart (protected — requires login) -----------------------------------

  async getCart(signal?: AbortSignal): Promise<CartItem[]> {
    const data = await request<unknown>('/api/cart/', { auth: true, signal });
    return unwrapList<CartItem>(data);
  },

  async addToCart(payload: {
    product_id: number | string;
    quantity?: number;
  }): Promise<CartItem> {
    return request<CartItem>('/api/cart/', {
      method: 'POST',
      auth: true,
      // Default quantity = 1 so callers can simply pass { product_id }.
      body: { quantity: 1, ...payload },
    });
  },

  /** Removes one line from the cart (cart row id, not product id). */
  async removeCartItem(cartItemId: number | string): Promise<void> {
    await request<unknown>(`/api/cart/${cartItemId}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  // --- Wishlist (protected — requires login) -------------------------------

  async getWishlist(signal?: AbortSignal): Promise<WishlistItem[]> {
    const data = await request<unknown>('/api/wishlist/', {
      auth: true,
      signal,
    });
    return unwrapList<WishlistItem>(data);
  },

  async addToWishlist(payload: {
    product_id: number | string;
  }): Promise<WishlistItem> {
    return request<WishlistItem>('/api/wishlist/', {
      method: 'POST',
      auth: true,
      body: payload,
    });
  },

  async removeWishlistItem(wishlistItemId: number | string): Promise<void> {
    await request<unknown>(`/api/wishlist/${wishlistItemId}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  // --- Orders (protected — requires login) ---------------------------------

  async getOrders(signal?: AbortSignal): Promise<Order[]> {
    const paths = ['/api/orders/', '/orders/'] as const;
    for (const path of paths) {
      try {
        const data = await request<unknown>(path, { auth: true, signal });
        return unwrapList<Order>(data);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    return [];
  },

  async getOrderById(orderId: number | string, signal?: AbortSignal): Promise<Order> {
    const paths = [`/api/orders/${orderId}`, `/orders/${orderId}/receipt`, `/orders/${orderId}`] as const;
    let lastError: unknown;
    for (const path of paths) {
      try {
        return await request<Order>(path, { auth: true, signal });
      } catch (e) {
        lastError = e;
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    throw lastError;
  },

  /** Creates an order from the current cart (grad backend: POST /api/cart/checkout). */
  async createOrder(signal?: AbortSignal): Promise<Order> {
    const paths = ['/api/cart/checkout', '/orders/', '/api/orders/'] as const;
    let lastError: unknown;
    for (const path of paths) {
      try {
        return await request<Order>(path, {
          method: 'POST',
          auth: true,
          body: {},
          signal,
        });
      } catch (e) {
        lastError = e;
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    throw lastError;
  },

  /** @deprecated Use createOrder */
  async checkout(signal?: AbortSignal): Promise<Order> {
    return this.createOrder(signal);
  },

  // --- Shops (public) -------------------------------------------------------

  async getShopById(shopId: number | string, signal?: AbortSignal): Promise<Shop | null> {
    const paths = [`/shops/${shopId}`, `/api/shops/${shopId}`] as const;
    for (const path of paths) {
      try {
        return await request<Shop>(path, { signal });
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 401 || e.status === 403 || e.status === 405)) continue;
        throw e;
      }
    }
    return null;
  },

  async getProductsBySeller(sellerId: number | string, signal?: AbortSignal): Promise<Product[]> {
    const all = await this.getProducts(signal);
    const bySeller = all.filter((p) => p.seller_id != null && String(p.seller_id) === String(sellerId));
    if (bySeller.length > 0) return bySeller;
    return all.filter((p) => String(p.shop_id) === String(sellerId));
  },

  async getAllShops(signal?: AbortSignal): Promise<Shop[]> {
    const paths = ['/shops/', '/api/shops/'] as const;
    for (const path of paths) {
      try {
        const data = await request<unknown>(path, { signal });
        return unwrapList<Shop>(data);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    return [];
  },

  async getShopProducts(shopId: number | string, signal?: AbortSignal): Promise<Product[]> {
    const paths = [`/shops/${shopId}/products`, `/api/shops/${shopId}/products`] as const;
    for (const path of paths) {
      try {
        const data = await request<unknown>(path, { signal });
        return unwrapList<Product>(data);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    return [];
  },

  async getShopBySellerId(sellerId: number | string, signal?: AbortSignal): Promise<Shop | null> {
    const paths = [
      `/shops/seller/${sellerId}`,
      `/api/shops/seller/${sellerId}`,
    ] as const;
    for (const path of paths) {
      try {
        return await request<Shop>(path, { signal });
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405 || e.status === 401 || e.status === 403)) continue;
        throw e;
      }
    }
    return this.getShopById(sellerId, signal);
  },

  async cancelOrder(orderId: number | string, signal?: AbortSignal): Promise<void> {
    const attempts: Array<{ path: string; method: 'POST' | 'DELETE' | 'PATCH'; body?: unknown }> = [
      { path: `/api/orders/${orderId}/cancel`, method: 'POST' },
      { path: `/orders/${orderId}/cancel`, method: 'POST' },
      { path: `/api/orders/${orderId}`, method: 'DELETE' },
      { path: `/api/orders/${orderId}`, method: 'PATCH', body: { status: 'cancelled' } },
      { path: `/orders/${orderId}`, method: 'DELETE' },
    ];
    let lastError: unknown;
    for (const { path, method, body } of attempts) {
      try {
        await request<unknown>(path, { method, auth: true, body, signal });
        return;
      } catch (e) {
        lastError = e;
        if (e instanceof ApiError && (e.status === 404 || e.status === 405 || e.status === 422)) continue;
        throw e;
      }
    }
    throw lastError;
  },

  async clearCart(items: { id: number | string }[]): Promise<void> {
    await Promise.all(items.map((item) => this.removeCartItem(item.id)));
  },

  // --- Follow / Shops (protected) ------------------------------------------

  async followShop(sellerId: number | string): Promise<void> {
    await request<unknown>(`/api/shops/${sellerId}/follow`, { method: 'POST', auth: true });
  },

  async unfollowShop(sellerId: number | string): Promise<void> {
    await request<unknown>(`/api/shops/${sellerId}/follow`, { method: 'DELETE', auth: true });
  },

  async getFollowerCount(sellerId: number | string, signal?: AbortSignal): Promise<number> {
    try {
      const data = await request<{ count: number } | number>(`/api/shops/${sellerId}/followers`, { signal });
      if (typeof data === 'number') return data;
      if (data && typeof data === 'object' && 'count' in data) return Number(data.count);
      return 0;
    } catch {
      return 0;
    }
  },

  async getFollowingIds(signal?: AbortSignal): Promise<number[]> {
    try {
      const data = await request<unknown>('/api/users/me/following', { auth: true, signal });
      if (Array.isArray(data)) return data.map(Number);
      if (data && typeof data === 'object' && 'ids' in data && Array.isArray((data as Record<string, unknown>).ids)) {
        return ((data as Record<string, unknown>).ids as unknown[]).map(Number);
      }
      return [];
    } catch {
      return [];
    }
  },

  // --- Seller orders --------------------------------------------------------

  async getSellerOrders(signal?: AbortSignal): Promise<Order[]> {
    const paths = ['/api/seller/orders', '/api/orders/seller', '/seller/orders'] as const;
    for (const path of paths) {
      try {
        const data = await request<unknown>(path, { auth: true, signal });
        return unwrapList<Order>(data);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 405)) continue;
        throw e;
      }
    }
    return [];
  },

  async notifyOrderReady(
    orderId: number | string,
    pickupFrom: string,
    pickupTo: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await request<unknown>(`/api/orders/${orderId}/notify-ready`, {
      method: 'POST',
      auth: true,
      body: { pickup_from: pickupFrom, pickup_to: pickupTo },
      signal,
    });
  },
};

export default api;
