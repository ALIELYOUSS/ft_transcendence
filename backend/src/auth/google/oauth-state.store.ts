import { randomBytes, timingSafeEqual } from 'crypto';
import type { CookieOptions, Request } from 'express';

export const OAUTH_STATE_COOKIE = 'oauthState';
const OAUTH_STATE_MAX_AGE = 10 * 60 * 1000;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

type StoreCallback = (error: Error | null, state?: string) => void;
type VerifyCallback = (error: Error | null, ok: boolean, info?: { message: string }) => void;

export class CookieStateStore {
  store(req: Request, _meta: unknown, callback: StoreCallback) {
    const state = randomBytes(24).toString('hex');
    req.res?.cookie(OAUTH_STATE_COOKIE, state, { ...cookieOptions, maxAge: OAUTH_STATE_MAX_AGE });
    callback(null, state);
  }

  verify(req: Request, providedState: string, callback: VerifyCallback) {
    const expected: unknown = req.cookies?.[OAUTH_STATE_COOKIE];
    req.res?.clearCookie(OAUTH_STATE_COOKIE, cookieOptions);

    const ok =
      typeof expected === 'string' &&
      typeof providedState === 'string' &&
      expected.length === providedState.length &&
      timingSafeEqual(Buffer.from(expected), Buffer.from(providedState));

    if (!ok) {
      callback(null, false, { message: 'Invalid OAuth state' });
      return;
    }
    callback(null, true);
  }
}
