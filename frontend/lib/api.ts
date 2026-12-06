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

function goToLogin() {
  const loginUrl = new URL('/auth/login', window.location.origin);
  loginUrl.searchParams.set('next', window.location.pathname);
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
