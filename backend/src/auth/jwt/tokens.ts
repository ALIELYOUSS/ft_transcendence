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

// Returns the user id stored in the token, or null if the token is fake or expired.
function readUserId(token: string, secretName: 'ACCESS_TOKEN_SECRET' | 'REFRESH_TOKEN_SECRET') {
  try {
    const payload = jwt.verify(token, getSecret(secretName));
    if (typeof payload === 'object' && typeof payload.sub === 'string') {
      return payload.sub;
    }
    return null;
  } catch {
    return null;
  }
}

export function readUserIdFromAccessToken(token: string): string | null {
  return readUserId(token, 'ACCESS_TOKEN_SECRET');
}

export function readUserIdFromRefreshToken(token: string): string | null {
  return readUserId(token, 'REFRESH_TOKEN_SECRET');
}
