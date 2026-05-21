/**
 * lib/auth.ts
 * -----------------------------------------------------------------------------
 * The "single source of truth" for whether the user is signed in. Every
 * screen that cares about the user's identity (profile, cart, wishlist,
 * chat...) reads from here, instead of each making its own AsyncStorage
 * calls and JWT decoding.
 *
 * How the pieces talk to each other:
 *
 *   ┌──────────────┐    login()/register()/logout()    ┌──────────────┐
 *   │   Screens    │ ───────────────────────────────▶ │  lib/auth.ts │
 *   │ (login, etc) │ ◀─────────── useAuth() ───────── │  (store)     │
 *   └──────────────┘                                   └──────┬───────┘
 *                                                              │ api.login(...) etc.
 *                                                              ▼
 *                                                       ┌──────────────┐
 *                                                       │   lib/api.ts │
 *                                                       └──────┬───────┘
 *                                                              │ HTTPS
 *                                                              ▼
 *                                                       Railway backend
 *
 * Why this small "store + hook" pattern (instead of a context provider):
 *   - No need to wrap the whole app in a provider — auth state is mounted
 *     once when the app boots and any component can read it directly.
 *   - `useSyncExternalStore` is the React 18+ official way to subscribe a
 *     component to an outside value safely (it avoids tearing where some
 *     parts of the screen would see "logged in" while others still see
 *     "logged out" during the same render).
 *   - The store is just a plain JavaScript object + a Set of listeners.
 *     It's small enough that we don't need a heavy library like Redux.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  api,
  ApiError,
  getAuthToken,
  setAuthToken,
  type User,
} from './api';

// Where we keep the user profile on the phone alongside the token. The token
// itself is owned by lib/api.ts (key: bomnous.jwt).
const USER_STORAGE_KEY = 'bomnous.user';

// -----------------------------------------------------------------------------
// STATE SHAPE
// -----------------------------------------------------------------------------
// `status` is a small state machine:
//   • 'loading'         — we haven't checked the phone's storage yet
//   • 'authenticated'   — there is a saved token (user is signed in)
//   • 'unauthenticated' — no saved token (user is signed out)
// Screens can switch on this directly to show splash / signed-in / login UI.

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type AuthState = {
  status: AuthStatus;
  user: User | null;
  token: string | null;
};

// We start in 'loading' so screens know NOT to redirect to login during the
// brief moment between app start and hydrate() finishing.
let state: AuthState = {
  status: 'loading',
  user: null,
  token: null,
};

// Listeners are functions React gives us via subscribe(); we call them
// every time the state changes so the affected components re-render.
const listeners = new Set<() => void>();

function emit(next: AuthState): void {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AuthState {
  return state;
}

// -----------------------------------------------------------------------------
// HYDRATE
// -----------------------------------------------------------------------------
/**
 * Reads the saved token + user from the phone's storage and updates the
 * store. Called once when the app starts (from the root layout), so the very
 * first frame the user sees already reflects "signed in" or "signed out".
 *
 * If anything goes wrong (corrupted storage, etc.) we fall back to
 * 'unauthenticated' rather than crashing — the user can always log in again.
 */
export async function hydrateAuth(): Promise<void> {
  try {
    const [token, userJson] = await Promise.all([
      getAuthToken(),
      AsyncStorage.getItem(USER_STORAGE_KEY),
    ]);
    const user = userJson ? (safeParse<User>(userJson) ?? null) : null;
    emit({
      status: token ? 'authenticated' : 'unauthenticated',
      user,
      token,
    });
  } catch {
    emit({ status: 'unauthenticated', user: null, token: null });
  }
}

// -----------------------------------------------------------------------------
// LOGIN
// -----------------------------------------------------------------------------
/**
 * Signs an existing user in. On success:
 *   1. Saves the JWT to AsyncStorage (so it survives app restarts).
 *   2. Saves the user profile alongside it.
 *   3. Flips the store to 'authenticated' so every subscribed screen updates.
 *
 * On failure: throws (so the calling screen can show an error banner).
 */
export async function login(
  email: string,
  password: string,
): Promise<AuthState> {
  const response = await api.login(email.trim(), password);

  // Persist JWT first so follow-up calls (e.g. profile) attach Authorization.
  await setAuthToken(response.access_token);

  let user = response.user ?? null;
  if (!user) {
    try {
      user = await api.getMyProfile();
    } catch {
      user = null;
    }
  }

  if (user) {
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    await AsyncStorage.removeItem(USER_STORAGE_KEY);
  }

  const next: AuthState = {
    status: 'authenticated',
    user,
    token: response.access_token,
  };
  emit(next);
  return next;
}

// -----------------------------------------------------------------------------
// REGISTER
// -----------------------------------------------------------------------------
/**
 * Creates a new account and signs the user in immediately afterwards.
 *
 * The screen collects username, email, password, and account type (buyer
 * or seller) — matching Bomnous Shops on the web. The chosen `role` is
 * sent to POST /auth/register as required by the backend.
 *
 * Some backends return a token directly from /register; others require a
 * follow-up /login call. We handle both — if no token came back, we
 * automatically perform the login. The calling screen doesn't have to
 * care which path was taken.
 */
export async function register(payload: {
  username: string;
  email: string;
  password: string;
  role: 'buyer' | 'seller';
}): Promise<AuthState> {
  const email = payload.email.trim();
  const username = payload.username.trim();
  const role = payload.role === 'seller' ? 'seller' : 'buyer';

  const response = await api.register({
    username,
    email,
    password: payload.password,
    role,
  });

  let token = response.access_token;
  let user = response.user ?? null;

  if (!token) {
    const loginResponse = await api.login(email, payload.password);
    token = loginResponse.access_token;
    user = loginResponse.user ?? user;
  }

  await setAuthToken(token);

  if (!user) {
    try {
      user = await api.getCurrentUser();
    } catch {
      try {
        user = await api.getMyProfile();
      } catch {
        user = null;
      }
    }
  }

  if (user) {
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    await AsyncStorage.removeItem(USER_STORAGE_KEY);
  }

  const next: AuthState = { status: 'authenticated', user, token };
  emit(next);
  return next;
}

// -----------------------------------------------------------------------------
// LOGOUT
// -----------------------------------------------------------------------------
/**
 * Clears the saved token + user from storage and flips the store back to
 * 'unauthenticated'. Any screen guarded by the auth state automatically
 * reacts (e.g. the profile tab will switch back to the "Sign in" view).
 */
export async function logout(): Promise<void> {
  await setAuthToken(null);
  try {
    await AsyncStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore — we're tearing down state, not blocking on storage.
  }
  emit({ status: 'unauthenticated', user: null, token: null });
}

/**
 * Refreshes the signed-in user from GET /users/profile and updates storage +
 * auth store. No-op if not authenticated.
 */
export async function refreshAuthUserFromServer(): Promise<void> {
  const snap = getSnapshot();
  if (snap.status !== 'authenticated' || !snap.token) return;
  try {
    let user: User;
    try {
      user = await api.getCurrentUser();
    } catch {
      user = await api.getMyProfile();
    }
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    emit({ ...snap, user });
  } catch {
    // Leave existing cached user; screens can retry on focus.
  }
}

export function isSellerUser(user: User | null | undefined): boolean {
  return String(user?.role ?? '').toLowerCase() === 'seller';
}

/** True when the API rejected the JWT (expired, missing, or invalid). */
export function isAuthApiError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.status === 403);
}

/**
 * Clears local session and sends the user to the login modal.
 * Use when a protected call fails with 401/403 so they are not stuck in a dead flow.
 */
export async function signOutAndRedirectToLogin(
  replace: (href: string) => void,
): Promise<void> {
  await logout();
  replace('/auth/login');
}

// -----------------------------------------------------------------------------
// HOOK
// -----------------------------------------------------------------------------
/**
 * The React hook every screen uses to read the auth state. It re-renders
 * the component automatically whenever the state changes (login, logout,
 * register, hydrate, etc.).
 *
 * Usage:
 *   const auth = useAuth();
 *   if (auth.status === 'authenticated') { ... }
 */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------

/**
 * Friendly error messages for the most common login/register failures. The
 * backend tries to be helpful, but raw messages like "Could not validate
 * credentials" feel cold to a user. We translate them.
 */
export function describeAuthError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'No internet connection. Please try again.';
    if (err.status === 401) return 'Wrong email or password.';
    if (err.status === 403) return "You don't have access to do that.";
    if (err.status === 404) return 'Account not found.';
    if (err.status === 409) return 'An account with that email already exists.';
    if (err.status === 422) return 'Please check your details and try again.';
    return err.message || 'Something went wrong.';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

/** JSON.parse that returns null on bad input instead of throwing. */
function safeParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
