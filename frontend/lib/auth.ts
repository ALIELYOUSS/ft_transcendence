import { apiFetch as sharedApiFetch } from '@/lib/api';
import { connectSocket, pauseSocket } from '@/lib/socket';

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

export function login(email: string, password: string) {
  return api<{ user?: User; twoFactorRequired?: boolean }>('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function refresh() {
  try {
    await api('/refresh', { method: 'POST' });
    return true;
  } catch {
    return false;
  }
}

export async function logout() {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem('sidekick-messages');
  }
  pauseSocket();
  await api('/logout', { method: 'POST' }).catch(() => undefined);
}

export async function deleteAccount(userId: string) {
  pauseSocket();
  try {
    const response = await sharedApiFetch(`/auth/${userId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Account deletion failed');
  } catch (error) {
    connectSocket();
    throw error;
  }
  sessionStorage.removeItem('sidekick-messages');
}

export async function getMe(): Promise<User | null> {
  try {
    const data = await api<{ user: User }>('/me');
    return data.user;
  } catch {
    return null;
  }
}

export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return sharedApiFetch(path.replace(/^\/api(?=\/)/, ''), init);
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

// Error code from the Google callback -> translation key (locales/*.json).
export const GOOGLE_ERRORS: Record<string, string> = {
  google_failed: 'auth.googleFailed',
  google_email_unverified: 'auth.googleUnverified',
  google_email_in_use: 'auth.googleEmailInUse',
};

export async function recognizeImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiFetch('/image-analysis/description', { method: 'POST', body: formData });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Could not recognize this image.');
  }

  const data: { description: string } = await response.json();
  return data.description;
}
