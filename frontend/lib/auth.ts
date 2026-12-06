import { apiFetch } from '@/lib/api';

export type User = {
  id: string;
  username: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  twoFactorEnabled: boolean;
  hasPassword?: boolean;
  createdAt: string;
  interests: { name: string }[];
};

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(`/auth${path}`, init);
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

export function login(email: string, password: string) {
  return api<{ user?: User; twoFactorRequired?: boolean }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function logout() {
  await api('/logout', { method: 'POST' }).catch(() => undefined);
}

export async function getMe(): Promise<User | null> {
  try {
    const data = await api<{ user: User }>('/me');
    return data.user;
  } catch {
    return null;
  }
}

export type TwoFactorSetup = {
  secret: string;
  otpauthUrl: string;
  qrCode: string;
};

export function setupTwoFactor() {
  return api<TwoFactorSetup>('/2fa/setup', { method: 'POST' });
}

export function enableTwoFactor(code: string) {
  return api<{ recoveryCodes: string[] }>('/2fa/enable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function disableTwoFactor(code: string) {
  return api('/2fa/disable', { method: 'POST', body: JSON.stringify({ code }) });
}

export function verifyTwoFactorLogin(code: string) {
  return api<{ user: User }>('/2fa/login', { method: 'POST', body: JSON.stringify({ code }) });
}

export const GOOGLE_ERRORS: Record<string, string> = {
  google_failed: 'Google sign-in failed. Please try again.',
  google_email_unverified: 'Your Google email address is not verified.',
};
