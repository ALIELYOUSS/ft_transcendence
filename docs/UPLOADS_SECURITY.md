# Uploads: how it works and security test plan (Burp Suite)

Code: `backend/src/uploads/` (controller, service, module), static serving in
`backend/src/main.ts:14-15`, proxy rules in `nginx/default.conf:17-24`.

## 1. How the upload feature works

| Endpoint (through nginx) | Auth | Field(s) | Allowed types | Stored at | Returned URL |
|---|---|---|---|---|---|
| `POST /api/uploads/image` | `Authorization: Bearer <access token>` | `file`, `type` = `posts` \| `avatars` | jpeg, png, webp, gif | `uploads/posts/<uuid>.<ext>` or `uploads/avatars/<uuid>.<ext>` | `fileUrl: /uploads/posts/<uuid>.jpg` (public) |
| `POST /api/uploads/chat/:chatId/attachment` | Bearer + must be a participant of an active chat | `file` | images, pdf, txt | `uploads/private/chat/<uuid>.<ext>` | none (private) |

Flow (`uploads.service.ts`):
1. `JwtGuard` checks the Bearer token **before** the file is parsed.
2. Multer keeps the file in memory (limit 5 MB).
3. `detectFile()` reads the **magic bytes** with `file-type`:
   - image: the client `Content-Type` must equal the detected type (line 36);
   - pdf: `Content-Type` must be `application/pdf` and the name must end in `.pdf`;
   - txt: name ends in `.txt`, `Content-Type` is `text/plain` or `application/octet-stream`, content is valid UTF-8 with no control bytes.
4. The **server** chooses the file name (`randomUUID()` + extension from the detected type), so the
   client file name never touches the disk path.
5. A row is written to `UploadedFile` (owner, original name, storage key, mime, size, purpose).
   If the DB write fails, the file is deleted.
6. Public images are served by `express.static` at `/uploads/posts/*` and `/uploads/avatars/*`.
   Nothing serves `uploads/private/` yet.

The frontend (`frontend/components/feed/feed.tsx:81-115`) uploads first, then sends the returned
`fileUrl` as `imageUrl` to `POST /api/posts`.

## 2. Vulnerabilities and weak points found

| # | Severity | Where | Problem |
|---|---|---|---|
| V1 | **Medium** | `posts/dto/create-post.dto.ts:11`, `posts.service.ts` | `imageUrl` is any string. It is not checked against `UploadedFile`, so a user can attach another user's upload, a chat path, or an arbitrary path; the frontend then requests `${API_URL}${imageUrl}` (`post_card.tsx:89-90`) from every viewer's browser. |
| V2 | **Medium** | whole module, `app.module.ts` | No rate limiting (no `@nestjs/throttler`). Unlimited 5 MB uploads per user means disk fill and memory pressure (Multer memory storage). |
| V3 | **Medium** | `uploads.service.ts` / posts / users | Orphan files: nothing deletes files when a post or user is deleted, or when an upload is never used. Combined with V2, the disk only grows. |
| V4 | **Medium (privacy)** | `uploads.service.ts:102` | Images are saved byte-for-byte: EXIF metadata (GPS location, camera, date) stays in public avatars and post images. |
| V5 | Low | `main.ts:14-15` | No `X-Content-Type-Options: nosniff`, no CSP, no `Content-Disposition` on served files (no Helmet). The magic-byte check only looks at the header, so polyglots (e.g. `GIF89a` + JavaScript) are accepted and stored. |
| V6 | Low | `controller.ts:45-50, 79-84` | Multer only limits `fileSize`; there are no `files` / `fields` / `parts` / `fieldSize` limits. |
| V7 | Low | `auth/dto/update-auth.dto.ts:17` | `avatarUrl` uses `@IsUrl()`: it accepts any external URL (tracking pixels, IP logging of viewers) and **rejects** the relative `/uploads/avatars/...` path the upload returns, so uploaded avatars cannot actually be set (functional bug). |
| V8 | Low | `uploads.service.ts:108` | `originalname` is stored and echoed unchanged (any length, any characters). Safe in React today, but becomes stored XSS if rendered with `dangerouslySetInnerHTML` or in an admin panel / email later. |
| V9 | Low | `uploads.service.ts:153,167` | Chat existence is leaked: 404 for an unknown or inactive chat, 403 for an existing chat you are not in. |
| V10 | Info | `nginx/default.conf:20` | `/uploads/` is proxied unchanged, so `POST /uploads/image` (without `/api`) also reaches the controller. Any future `/api`-only protections would be bypassed. |
| V11 | Info | `main.ts:24` | Swagger is public at `https://localhost/api/docs` and lists every route. |
| V12 | Info | design | Chat files are stored but cannot be downloaded (no endpoint). When one is added, it must check chat membership (IDOR risk) and send `Content-Disposition: attachment` (PDFs can contain JavaScript). |

Already OK: path traversal through the file name (server-generated name), extension
spoofing (`shell.php` with PNG bytes is saved as `.png`), unauthenticated upload (guard runs first),
directory traversal on static serving (`/uploads/posts/..%2fprivate/...` returns 404).

## 3. Burp Suite test plan

### Setup
1. Proxy the browser through Burp, accept the self-signed cert, log in at `https://localhost`.
2. Create a post with an image. In **Proxy → HTTP history**, send `POST /api/uploads/image` to
   **Repeater** (Ctrl+R). Keep the `Authorization: Bearer ...` header (access token lasts 15 min;
   log in again or replay `POST /api/auth/refresh` to get a new one).
3. Make a second user (user B) for the access-control tests.

Base request:
```
POST /api/uploads/image HTTP/1.1
Host: localhost
Authorization: Bearer <token>
Content-Type: multipart/form-data; boundary=----X

------X
Content-Disposition: form-data; name="type"

posts
------X
Content-Disposition: form-data; name="file"; filename="a.png"
Content-Type: image/png

<PNG bytes>
------X--
```

### A. Authentication (expected: 401 for all)
| Test | Change |
|---|---|
| A1 | Remove the `Authorization` header |
| A2 | `Authorization: Bearer abc` |
| A3 | Expired token (wait 15 min) |
| A4 | Token with `alg: none` / modified payload (Burp **JWT Editor** extension) |
| A5 | Same requests on `POST /uploads/image` (no `/api`, V10) |

### B. File type validation (expected: 400 unless noted)
| Test | filename | Content-Type | Body | Expected |
|---|---|---|---|---|
| B1 | `a.png` | `image/png` | real PNG | 201, `.png` |
| B2 | `a.php` | `image/png` | real PNG | 201, saved as `.png` (name ignored) |
| B3 | `a.png` | `image/png` | `<?php system($_GET[c]); ?>` | 400 Unsupported |
| B4 | `a.png` | `image/jpeg` | real PNG | 400 mismatch |
| B5 | `a.svg` | `image/svg+xml` | `<svg onload=alert(1)>` | 400 |
| B6 | `a.html` | `text/html` | `<script>alert(1)</script>` | 400 |
| B7 | `a.gif` | `image/gif` | `GIF89a/*` + `*/=alert(document.domain);` | **201: polyglot accepted (V5)** |
| B8 | `a.png` | `image/png` | PNG header + `<script>` appended | **201 (V5)**, then open the URL and check the response headers |
| B9 | `a.pdf`, `type=posts` | `application/pdf` | real PDF | 400 (images only) |
| B10 | `a.txt`, `type=posts` | `text/plain` | `hello` | 400 |
| B11 | `type=../../etc` / `type=private` / missing `type` / `type[]=posts` | | PNG | 400 Invalid upload type |
| B12 | two `file` parts in one request | | | 400 (Unexpected field) |
| B13 | file field named `image` instead of `file` | | | 400 |

### C. Size and resource limits
| Test | What | Expected / check |
|---|---|---|
| C1 | 4.9 MB PNG | 201 |
| C2 | exactly 5 MB and 5 MB + 1 byte | 413 from nginx or Multer (check which one answers) |
| C3 | Remove `Content-Length` / use `Transfer-Encoding: chunked` with 20 MB | rejected, no crash |
| C4 | 1000 extra text fields, or a 10 MB text field | **Accepted / slow: no field limits (V6)** |
| C5 | **Intruder**, null payloads, 200 uploads in a row | **All 201: no rate limit (V2)**; watch `du -sh data/uploads` |
| C6 | **Turbo Intruder**, 50 parallel 5 MB uploads | backend memory (`docker stats`), still responds? |
| C7 | PNG of 1×1 KB claiming 30000×30000 pixels ("pixel flood") | Server accepts; open the post: does the browser freeze? |

### D. Filename / metadata
| Test | filename | Check |
|---|---|---|
| D1 | `../../../../tmp/x.png` | stored with UUID name; `originalName` in response |
| D2 | `"><img src=x onerror=alert(1)>.png` | echoed in response (V8); check every place that displays it |
| D3 | 5000-character name | accepted? DB error? |
| D4 | `a.png%00.php`, unicode RTL `a‮gnp.php` | stored as `.png` |
| D5 | JPEG photo taken with GPS on | download `fileUrl`, run `exiftool`: **GPS still present (V4)** |

### E. Served files
| Test | Request | Expected |
|---|---|---|
| E1 | `GET /uploads/posts/<uuid>.png` | 200; note headers: **no `nosniff`, no CSP (V5)** |
| E2 | `GET /uploads/posts/../../package.json`, `..%2f`, `%2e%2e%2f`, `..%5c` | 403/404 |
| E3 | `GET /uploads/private/chat/<uuid>.pdf` | 404 |
| E4 | `GET /uploads/posts/` and `/uploads/avatars/` | 404, no listing |
| E5 | `GET /uploads/posts/<uuid>.png` without login | 200: posts/avatars are public by design (UUID = unguessable, not secret) |

### F. Chat attachments (access control)
| Test | Request | Expected |
|---|---|---|
| F1 | User A uploads to a chat A is in | 201, **no** `fileUrl` |
| F2 | User B uploads to user A's chat | 403 |
| F3 | Random UUID chatId | **404 vs 403 tells B which chats exist (V9)** |
| F4 | chatId `not-a-uuid`, `../x`, SQL like `' OR 1=1--` | 400 (ParseUUIDPipe) |
| F5 | Chat set `isActive=false` (Adminer) | 404 |
| F6 | `.exe`, `.zip`, `.docx`, `.html` | 400 |
| F7 | PDF with JavaScript (`/OpenAction /JS`) | 201 (stored; risky when downloads are added, V12) |
| F8 | `a.txt` with `\x00` / invalid UTF-8 | 400 |

### G. Using uploads in posts / profile
| Test | Request | Expected now |
|---|---|---|
| G1 | `POST /api/posts` `{"imageUrl":"/uploads/posts/<user B's uuid>.png"}` | **201: another user's image (V1)** |
| G2 | `{"imageUrl":"/uploads/private/chat/<uuid>.pdf"}` | **201 (V1)** |
| G3 | `{"imageUrl":"/../../auth/logout"}`, `{"imageUrl":"https://evil.example/x.png"}` | **201 (V1)**; open the feed and watch which requests the browser makes |
| G4 | `PATCH /api/auth/<id>` `{"avatarUrl":"/uploads/avatars/<uuid>.png"}` | **400: uploaded avatars cannot be set (V7)** |
| G5 | `{"avatarUrl":"https://your-server/pixel.png"}` | **200: tracking pixel (V7)** |
| G6 | `{"avatarUrl":"javascript:alert(1)"}`, `data:image/svg+xml,...` | 400 |
| G7 | Delete a post, then `GET` its `imageUrl` | **still 200: file not deleted (V3)** |

## 4. Fixes to do (in priority order)
1. **V1** - Send `fileId` instead of `imageUrl`; in `PostsService` check the `UploadedFile` exists,
   `ownerId === userId`, `purpose === 'POST'`, then build the URL on the server.
   Same for avatars (`purpose === 'AVATAR'`), which also fixes V7.
2. **V2** - Add `@nestjs/throttler` (e.g. 10 uploads/minute per user) and a per-user storage quota.
3. **V4/V5** - Re-encode images with `sharp` (`.rotate()` then output): strips EXIF and destroys
   polyglots. Add `helmet()` and `setHeaders` on `serveStatic` with
   `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'`.
4. **V3** - Delete the file on post/user delete; a cron job removing `UploadedFile` rows older than
   24 h that are not linked to anything.
5. **V6** - Multer `limits: { files: 1, fields: 5, fieldSize: 1024, parts: 6 }`.
6. **V8** - Trim `originalname` (`path.basename`, max 255 chars, strip control characters).
7. **V9** - Return 403 for both "not found" and "not a member".
8. **V10/V11** - Only expose `GET /uploads/(posts|avatars)/` in nginx; disable Swagger in production.
