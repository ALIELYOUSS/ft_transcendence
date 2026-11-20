/*
 * Auth helpers for the frontend (same functions as before, updated for the cookie backend).
 *
 * The backend keeps BOTH tokens in httpOnly cookies: JavaScript never sees them and the
 * browser sends them by itself. So there is no token to store here any more:
 * - login() just returns the user (the backend sets the cookies)
 * - getMe() asks GET /api/auth/me who is logged in
 * - apiFetch() comes from lib/api.ts and refreshes the cookies on a 401
 */

import { apiFetch as sharedApiFetch } from '@/lib/api';

export type User = {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  interests: { name: string }[];
};

// JSON in and out; turns API errors into an Error with a readable message.
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await sharedApiFetch(`/auth${path}`, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(message || 'Something went wrong');
  }
  return data as T;
}

export function register(body: {
  username: string;
  email: string;
  password: string;
  interests: string[];
}) {
  return api<User>('/register', { method: 'POST', body: JSON.stringify(body) });
}

export async function login(email: string, password: string) {
  const data = await api<{ user: User }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return data.user;
}

/** Gets new cookies with the refresh cookie. Returns false if not logged in. */
export async function refresh() {
  try {
    await api('/refresh', { method: 'POST' });
    return true;
  } catch {
    return false;
  }
}

export async function logout() {
  await api('/logout', { method: 'POST' }).catch(() => undefined);
}

/** The logged-in user, or null. */
export async function getMe(): Promise<User | null> {
  try {
    const data = await api<{ user: User }>('/me');
    return data.user;
  } catch {
    return null;
  }
}

/**
 * fetch for our API with the login cookies; on 401 it refreshes once and retries.
 * Accepts full paths like "/api/posts" (older code) as well as "/posts".
 */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const pathWithoutApi = path.replace(/^\/api(?=\/)/, '');
  return sharedApiFetch(pathWithoutApi, init);
}

/**
 * The access token is an httpOnly cookie now, so JavaScript can't read its expiry.
 * Kept so existing pages still compile; always returns null.
 */
export function accessTokenExpiry(): Date | null {
  return null;
}

// Error codes the backend puts in /auth/login?error=... after a failed Google sign-in.
export const GOOGLE_ERRORS: Record<string, string> = {
  google_failed: 'Google sign-in failed. Please try again.',
  google_email_unverified: 'Your Google email address is not verified.',
};
