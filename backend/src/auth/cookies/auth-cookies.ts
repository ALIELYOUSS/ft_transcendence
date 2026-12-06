import type { CookieOptions, Response } from 'express';

export const ACCESS_TOKEN_COOKIE = 'accessToken';
export const REFRESH_TOKEN_COOKIE = 'refreshToken';
export const TWO_FACTOR_LOGIN_COOKIE = 'twoFactorLoginToken';

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const TWO_FACTOR_LOGIN_MAX_AGE = 5 * 60 * 1000;

export const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
};

export function setAuthCookies(response: Response, tokens: { accessToken: string; refreshToken: string }) {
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

export function setTwoFactorLoginCookie(response: Response, token: string) {
  response.cookie(TWO_FACTOR_LOGIN_COOKIE, token, {
    ...baseCookieOptions,
    maxAge: TWO_FACTOR_LOGIN_MAX_AGE,
  });
}

export function clearTwoFactorLoginCookie(response: Response) {
  response.clearCookie(TWO_FACTOR_LOGIN_COOKIE, baseCookieOptions);
}
