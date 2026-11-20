import type { CookieOptions, Response } from 'express';

export const ACCESS_TOKEN_COOKIE = 'accessToken';
export const REFRESH_TOKEN_COOKIE = 'refreshToken';

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000; // matches the 15m JWT expiry
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // matches the 7d JWT expiry

// 'lax' (not 'strict') so the cookies set during the Google redirect survive
// the cross-site navigation back to the frontend. Cross-site POSTs still omit them.
const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

export function setAuthCookies(
  response: Response,
  tokens: { accessToken: string; refreshToken: string }
) {
  response.cookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    ...baseCookieOptions,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  response.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    ...baseCookieOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

export function clearAuthCookies(response: Response) {
  response.clearCookie(ACCESS_TOKEN_COOKIE, baseCookieOptions);
  response.clearCookie(REFRESH_TOKEN_COOKIE, baseCookieOptions);
}
