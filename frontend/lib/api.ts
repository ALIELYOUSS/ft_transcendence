// Use apiFetch() instead of fetch() to call our backend.
//
//   const response = await apiFetch('/auth/me');
//   const response = await apiFetch('/slots', { method: 'POST', body: JSON.stringify(slot) });
//
// What it does for you:
//   1. Adds "/api" in front of the path and sends the login cookies.
//   2. If the backend answers 401 (the 15-minute access token expired), it asks for
//      new tokens with POST /api/auth/refresh, then tries your request ONE more time.
//   3. If the refresh fails too (refresh token expired, or the user logged out),
//      it sends the user to the login page.
//
// It returns the normal fetch Response, so you use it exactly like fetch().

const API_BASE_URL = '/api';

// Requests that must NOT trigger a refresh:
// a 401 from login means "wrong password", not "token expired"
// (and from /auth/2fa/login: "wrong code" or "sign-in expired").
const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/2fa/login',
];

// If several requests get a 401 at the same time, they all wait for the SAME refresh.
// Two refreshes in parallel would break: the first one replaces the refresh token,
// so the second one would send an old token and log the user out.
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

// A full page load (not router.push) on purpose: this is a plain function, not a React
// component, and reloading clears everything the logged-out user had on screen.
function goToLogin() {
  const currentPage = window.location.pathname;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/auth/login?next=${encodeURIComponent(currentPage)}`;
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  // Most of our requests send JSON; set the header unless the caller chose another one
  // (or sends FormData, where the browser must set it).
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

  // New cookies are set: try the original request again, once.
  return sendRequest();
}


export async function recognizeImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiFetch("/image-analysis/description", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(
      error?.message || "Could not recognize this image."
    );
  }

  const data: { description: string } = await response.json();
  return data.description;
}
