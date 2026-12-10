import { randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';

type SecretName = 'ACCESS_TOKEN_SECRET' | 'REFRESH_TOKEN_SECRET';

// Only accept tokens signed the way we sign them (HMAC SHA-256).
// Without this, verify() trusts the "alg" written inside the token itself.
const VERIFY_OPTIONS = { algorithms: ['HS256'] as jwt.Algorithm[] };

function getSecret(name: SecretName): string {
  const secret = process.env[name];
  if (!secret) {
    throw new Error(`${name} is missing from the .env file`);
  }
  return secret;
}

function getTwoFactorLoginSecret(): string {
  return `${getSecret('ACCESS_TOKEN_SECRET')}:two-factor-login`;
}

export function createAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, getSecret('ACCESS_TOKEN_SECRET'), { expiresIn: '15m' });
}

export function createRefreshToken(userId: string, sessionId: string): string {
  return jwt.sign({ sub: userId, nonce: randomBytes(16).toString('hex') }, getSecret('REFRESH_TOKEN_SECRET'), {
    expiresIn: '7d',
    jwtid: sessionId,
  });
}

export function createTwoFactorLoginToken(userId: string): string {
  return jwt.sign({ sub: userId }, getTwoFactorLoginSecret(), { expiresIn: '5m' });
}

export type AccessTokenPayload = { userId: string; expiresAt: number };

export function readAccessToken(token: string): AccessTokenPayload | null {
  try {
    const payload = jwt.verify(token, getSecret('ACCESS_TOKEN_SECRET'), VERIFY_OPTIONS);
    if (typeof payload === 'object' && typeof payload.sub === 'string' && typeof payload.exp === 'number') {
      return { userId: payload.sub, expiresAt: payload.exp * 1000 };
    }
    return null;
  } catch {
    return null;
  }
}

export function readUserIdFromAccessToken(token: string): string | null {
  return readAccessToken(token)?.userId ?? null;
}

export function readRefreshToken(token: string): { userId: string; sessionId: string } | null {
  try {
    const payload = jwt.verify(token, getSecret('REFRESH_TOKEN_SECRET'), VERIFY_OPTIONS);
    if (typeof payload === 'object' && typeof payload.sub === 'string' && typeof payload.jti === 'string') {
      return { userId: payload.sub, sessionId: payload.jti };
    }
    return null;
  } catch {
    return null;
  }
}

export function readUserIdFromTwoFactorLoginToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, getTwoFactorLoginSecret(), VERIFY_OPTIONS);
    return typeof payload === 'object' && typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
