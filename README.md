# WeMeet — `merge_test` integration report

`merge_test` holds **every teammate's frontend** in one app, with one shared layout
(Salah's sidebar and top bar on every logged-in page), on top of **Ali's backend**
(auth) plus **Marwan's slots API**, which the map and calendar need.

| Part | Comes from |
|---|---|
| `frontend/` | Marwan, Ghita, Salah, Oumaima, Ali (login/signup) |
| `backend/` | Ali (`alel-you`) + Marwan's `backend/src/slots/` |
| Docker, nginx | Ali |

Last update: 20 November 2026.

> **3 December 2026:** deployment + auth audit (bugs found, not fixed) and the new
> two-factor authentication: see [`README_AUTH_DEPLOY_2FA.md`](README_AUTH_DEPLOY_2FA.md).

---

## Run it

```bash
cp .env.example .env                    # database settings, ports, public URL
cp backend/.env.example backend/.env    # backend secrets (JWT, Google)
docker compose up -d --build
```

Open **https://localhost**. The HTTPS certificate is self-signed: accept the browser
warning once.

| Service | Normal machine | 1337 cluster |
|---|---|---|
| App | https://localhost | https://localhost:8443 |
| API | https://localhost/api | https://localhost:8443/api |
| API docs (Swagger) | https://localhost/api/docs | https://localhost:8443/api/docs |
| HTTP (redirects to HTTPS) | http://localhost | http://localhost:8000 |
| Database viewer (Adminer) | http://localhost:8080 | http://localhost:9090 |

### On the 1337 cluster

Ports under 1024 (80, 443) and 8080 are reserved on the cluster posts. The same code
runs there; only `.env` changes. In `.env` set:

```bash
PUBLIC_URL=https://localhost:8443
HTTPS_PORT=8443
HTTP_PORT=8000
ADMINER_PORT=9090
```

For Google sign-in, add `https://localhost:8443/api/auth/google/callback` to the
Authorized redirect URIs in Google Cloud Console (next to `https://localhost/...`).

### How the configuration works

- **One public URL.** `PUBLIC_URL` in `.env` is the address in the browser.
  `docker-compose.yml` builds `FRONTEND_URL` and the Google callback URL from it, so they
  can never point to a different port (this was the "port 0" Google bug).
- **All published ports come from `.env`** (`HTTPS_PORT`, `HTTP_PORT`, `ADMINER_PORT`,
  `DB_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`), with normal defaults.
- **nginx makes its own certificate** while its image is built (`nginx/Dockerfile`,
  `openssl`, valid one year). No certificate or key is stored in git or needed on disk.
- **nginx keeps the port** the browser used (`Host: $http_host`, `X-Forwarded-Host`,
  `X-Forwarded-Port`), so redirects from the backend and from Next.js stay on `:8443`.

API tests for VS Code (REST Client extension): `backend/.http.rest`
(on the cluster, change `@baseUrl` at the top to `https://localhost:8443/api`).

---

## What was merged

| # | From | What came in |
|---|---|---|
| 1 | **big_enzo** (Marwan) | Map connected to the backend, slot colour tokens |
| 2 | **ghita** (Ghita) | Her two latest chat fixes, which were missing (committed with Ghita as author) |
| 3 | **alel-you** (Ali) | Cookie auth, `GET /auth/me`, responsive login/signup, `proxy.ts`, `apiFetch` |
| 4 | **sbouaa** (Salah) | Profile `/s_profile`, `/settings/*`, the app shell, UI components, post images |
| 5 | fix | The chat did not compile (string vs number ids): fixed to string ids |
| 6 | **merge-dev** (Oumaima) | `/feed`, `/profile`, the feed components |
| 7 | shell | Salah's sidebar + top bar on every page, sizes fixed, links fixed |

These are real git merges: everyone's commits and authorship are kept in the history.

Cleanup on top of the merges:

- after login you land on the page you asked for (`?next=`) or on `/feed`;
  after Google sign-in, on `/feed`
- nginx no longer sends `/` to the login page (the app decides: `/feed`, or login
  for visitors), so logged-in users opening the site are not shown the login form
- removed files the merge made obsolete: `Sbouaa.md`, `frontend/app/colors.css`
  (replaced by `globals.css`), `components/feed/header.tsx` (replaced by the shared top bar)
- fixed the 3 lint errors (`create_post.tsx`, `slot-dialog.tsx`) without changing behaviour

---

## Decisions the team should know

1. **Only the frontend was taken from `sbouaa` and `merge-dev`.**
   Both branches started from an old snapshot and would have deleted the backend,
   Docker, nginx, the database migrations and the login pages. Everything outside
   `frontend/` stays as it was on `merge_test`.

2. **One app shell for every logged-in page.**
   Feed, map, calendar, chat, profiles and settings live in `frontend/app/(shell)/`.
   `(shell)` is a Next.js *route group*: the folder name is not part of the URL,
   so `app/(shell)/chat/page.tsx` is still `/chat`.
   Login, signup, terms and privacy stay outside the shell (no sidebar for visitors).
   The two old sidebars (`components/layout/leftbar.tsx`, `components/leftbar.tsx`)
   were removed.

3. **Salah's grey text colour was renamed.**
   `--color-muted` already existed (calendar theme, almost white), so Salah's grey
   is now `--color-ink-muted`, used as `text-ink-muted`.

4. **Oumaima's `lib/auth.ts` works with cookies now.**
   It was written for the old design (token kept in JavaScript memory). The function
   names are the same (`login`, `getMe`, `logout`, `refresh`, `apiFetch`), so her
   pages did not change.

5. **`globals.css` lives on `merge_test`.** Change it here, not on personal branches,
   so nobody gets merge conflicts.

---

## Navigation

```
┌──────┬───────────────────────────────────────────────┐
│ logo │  [ search ...............]   🔔  [+ Propose Slot]  (avatar)
│      ├───────────────────────────────────────────────┤
│ Feed │                                               │
│ Expl.│                 page content                  │
│ Cal. │                                               │
│ Msg. │                                               │
│ Prof.│                                               │
│ Set. ├───────────────────────────────────────────────┤
│      │  footer                                       │
└──────┴───────────────────────────────────────────────┘
On phones the sidebar becomes a bar at the bottom of the screen.
```

| Item | Goes to |
|---|---|
| WeMeet logo, and `/` | `/feed` |
| Feed | `/feed` |
| Explore | `/map` |
| Calendar | `/slot` |
| Messages | `/chat` |
| Profile | `/s_profile` |
| Settings | `/settings` |
| "Propose Slot" button, menu "Slots" | `/slot` |
| Menu "Log Out" | logs out (clears the cookies), then `/auth/login` |

To add or rename a page in the menu, edit the `items` list in
`frontend/components/shell/Sidebar.tsx`: the desktop sidebar and the phone bar
both follow it.

### Layout fixes in the shell

- **Sidebar**: sticky and as tall as the screen, so its icons stay centred in the
  window (on long pages they used to end up below the screen).
- **Top bar**: fixed height with everything on one middle line (an extra top
  padding pushed it down).
- **Phones**: bottom navigation bar, logo in the top bar, space so the bar never
  hides the end of a page.

---

## For every teammate

- **Calling the API:** use `apiFetch('/posts')` from `frontend/lib/api.ts` instead of
  `fetch('/api/posts')`. It sends the login cookies and, when the 15-minute access
  token expires, refreshes it and retries, so users are not logged out.
- **Who is logged in:** `GET /api/auth/me` returns `{ user }`.
  In a backend module: `@UseGuards(JwtGuard)` + `@CurrentUserId() userId: string`.
- **Pages are protected:** `frontend/proxy.ts` sends visitors without a login cookie
  to `/auth/login`.
- **Passwords:** 8 to 72 characters on signup and change-password.

---

## Tested (20 November 2026)

Everything below ran against the real Docker stack through nginx (`https://localhost`).

| Check | Result |
|---|---|
| Frontend: `tsc`, `next build` (19 pages) | pass |
| Frontend: ESLint | 0 errors, 4 warnings (`<img>` for avatars/previews, one map hook) |
| Backend: `tsc`, `oxlint`, `nest build` | pass |
| Backend: Jest unit tests | 2/2 pass |
| API: 22 auth tests from `backend/.http.rest`, 5 slots tests, 4 page/asset checks | 32/32 pass |
| Browser: protected page → login → wrong password error → login → back to the page | pass |
| Browser: tokens are httpOnly (JavaScript cannot read them) | pass |
| Browser: every sidebar link, logo, "Propose Slot", `/` → `/feed` | pass |
| Browser: 8 pages open with no JavaScript error | pass |
| Browser: "Log Out" in the menu → login page, `/api/auth/me` → 401 | pass |

The same API and browser tests were run a second time with the cluster ports
(`8443`, `8000`, `9090`, nothing on 80 or 443): all pass. Google's `redirect_uri` is
`https://localhost:8443/api/auth/google/callback` there.

Test users were deleted afterwards.

### The `clusster-v` bug report, after this merge

`clusster-v` is no longer needed: this branch runs on the cluster. Its `BUGS.md`, item by item:

| # | Bug | Status |
|---|---|---|
| 1 | Google callback URL with port `0` | fixed: built from `PUBLIC_URL` |
| 2 | Google callback page expects tokens in the URL | fixed: tokens only in httpOnly cookies |
| 3 | Login does not keep you logged in / no redirect | fixed: cookies + redirect to `?next=` or `/feed` |
| 4 | CORS origin without the `:8443` port | fixed: `FRONTEND_URL` = `PUBLIC_URL` |
| 5 | Self-signed certificate not trusted | expected for local HTTPS: accept the warning once |
| 6 | Missing `X-Forwarded-Host` / `X-Forwarded-Port` | fixed in nginx |
| 7 | Frontend has no cookie session flow | fixed: `apiFetch`, `/auth/me`, `proxy.ts` |
| 8 | Access token in the redirect URL | fixed: never in a URL |

---

## Still to do

| What | Why | Who |
|---|---|---|
| Merge Oumaima's posts backend | The feed shows "Could not load posts" until `/api/posts` exists (it is on `merge-dev`, with an older auth version, so it needs care) | Oumaima + Ali |
| Pick one profile page | `/s_profile` is Salah's real profile; `/profile` is Oumaima's small auth test page | Team |
| Real user in the account menu | It still shows Salah's sample user; connect it to `/api/auth/me` | Salah |
| "Guidelines" and "Support" pages | The footer links to pages that don't exist yet | Team |
| **Protect the slots API** | `/api/slots` has no `JwtGuard`: anyone can create, edit or delete any slot, and `join`/`leave` take the user id from the URL. Use `@UseGuards(JwtGuard)` + `@CurrentUserId()` | Marwan |
| Unused components | `components/slot/month-calendar-view.tsx`, `components/slot/booking-dialog.tsx`, `components/feed/likes.tsx` are not used yet: finish or remove | Marwan, Oumaima |
| **Change the leaked secrets** | `clusster-v` had `.env`, `backend/.env` and the nginx private key committed to GitHub. Generate new JWT secrets and a new Google client secret, and change the database password | Ali, Salah |
