const API_BASE_URL = '/api';

const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/2fa/login',
];

let refreshInProgress: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (!refreshInProgress) {
    refreshInProgress = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(response => response.ok)
      .catch(() => false)
      .finally(() => {
        refreshInProgress = null;
      });
  }
  return refreshInProgress;
}

// Only same-site paths are allowed after login. Checking startsWith('/') is not enough:
// browsers read "/\\evil.com" like "//evil.com", which leaves the site.
export function safeNextPath(next: string | null, fallback = '/feed'): string {
  if (!next) return fallback;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

let redirectingToLogin = false;

function goToLogin() {
  // Several requests can fail at once: redirect only once.
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  const loginUrl = new URL('/auth/login', window.location.origin);
  // Keep the query too, so /slot?slotId=… reopens the same Slot after login.
  loginUrl.searchParams.set('next', `${window.location.pathname}${window.location.search}`);
  window.location.assign(loginUrl);
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const sendRequest = () =>
    fetch(`${API_BASE_URL}${path}`, { ...options, headers, credentials: 'include' });

  const response = await sendRequest();

  const canRefresh = !NO_REFRESH_PATHS.some(noRefreshPath => path.startsWith(noRefreshPath));
  if (response.status !== 401 || !canRefresh) {
    return response;
  }

  const refreshed = await refreshTokens();
  if (!refreshed) {
    goToLogin();
    return response;
  }

  return sendRequest();
}
