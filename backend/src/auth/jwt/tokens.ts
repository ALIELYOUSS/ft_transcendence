import jwt from 'jsonwebtoken';

// Everything about creating and checking JWTs lives in this file.
//
// We use two tokens:
//   - access token  : short life (15 min), sent with every request to prove who you are
//   - refresh token : long life (7 days), only used to get a new access token

function getSecret(name: 'ACCESS_TOKEN_SECRET' | 'REFRESH_TOKEN_SECRET'): string {
  const secret = process.env[name];
  if (!secret) {
    throw new Error(`${name} is missing from the .env file`);
  }
  return secret;
}

export function createAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, getSecret('ACCESS_TOKEN_SECRET'), { expiresIn: '15m' });
}

export function createRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId }, getSecret('REFRESH_TOKEN_SECRET'), { expiresIn: '7d' });
}

// Two-factor login: after the right password, a user with 2FA does NOT get the two
// tokens above yet. They get this 5-minute token instead, which only proves
// "the password was correct, now waiting for the 6-digit code" (see two-factor/).
// It is signed with its own key (derived from ACCESS_TOKEN_SECRET, so no new .env
// variable), so it can never be accepted as an access token by JwtGuard.
function getTwoFactorLoginSecret(): string {
  return `${getSecret('ACCESS_TOKEN_SECRET')}:two-factor-login`;
}

export function createTwoFactorLoginToken(userId: string): string {
  return jwt.sign({ sub: userId }, getTwoFactorLoginSecret(), { expiresIn: '5m' });
}

// Returns the user id stored in the token, or null if the token is fake or expired.
function readUserId(token: string, getKey: () => string) {
  try {
    const payload = jwt.verify(token, getKey());
    if (typeof payload === 'object' && typeof payload.sub === 'string') {
      return payload.sub;
    }
    return null;
  } catch {
    return null;
  }
}

export function readUserIdFromAccessToken(token: string): string | null {
  return readUserId(token, () => getSecret('ACCESS_TOKEN_SECRET'));
}

export function readUserIdFromRefreshToken(token: string): string | null {
  return readUserId(token, () => getSecret('REFRESH_TOKEN_SECRET'));
}

export function readUserIdFromTwoFactorLoginToken(token: string): string | null {
  return readUserId(token, getTwoFactorLoginSecret);
}
