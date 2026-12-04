import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

// TOTP = "Time-based One-Time Password" (RFC 6238), the 6-digit codes shown by
// Google Authenticator, Authy, Microsoft Authenticator, 1Password, ...
//
// How it works, in short:
//   1. The server and the phone share a random SECRET (given once, with a QR code).
//   2. Every 30 seconds both sides compute: HMAC-SHA1(secret, number of 30-second
//      periods since 1970) and turn the result into 6 digits.
//   3. If the code typed by the user equals the code the server computes, it is valid.
// Nothing is sent over the network between the phone and the server: only the clock
// and the shared secret have to match.
//
// Only Node's built-in `crypto` is used here, no library.

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
// Also accept the code of the previous and next 30-second period,
// so a phone clock that is a few seconds off still works.
const ALLOWED_CLOCK_DRIFT_STEPS = 1;

// Authenticator apps expect the secret in Base32 (letters A-Z and digits 2-7).
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(data: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(text: string): Buffer {
  const cleaned = text.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of cleaned) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      throw new Error('Invalid Base32 character');
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// 20 random bytes = 160 bits, the size RFC 4226 recommends for HMAC-SHA1.
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

// Number of 30-second periods since 1970. This is the "counter" both sides use.
export function getTimeStep(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
}

// The code for one 30-second period (RFC 4226 "HOTP" with the time step as counter).
export function generateTotpCode(secret: string, timeStep: number, digits = TOTP_DIGITS): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(timeStep));

  const hmac = createHmac('sha1', base32Decode(secret)).update(counter).digest();

  // "Dynamic truncation": the last 4 bits choose where to read 4 bytes from.
  const offset = hmac[hmac.length - 1] & 0x0f;
  const number = hmac.readUInt32BE(offset) & 0x7fffffff;

  return (number % 10 ** digits).toString().padStart(digits, '0');
}

// Returns the time step the code belongs to, or null if the code is wrong.
// The caller saves that step so the same code cannot be used twice (replay).
export function findTotpTimeStep(secret: string, code: string, nowMs: number = Date.now()): number | null {
  if (!new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(code)) {
    return null;
  }

  const currentStep = getTimeStep(nowMs);
  for (let drift = -ALLOWED_CLOCK_DRIFT_STEPS; drift <= ALLOWED_CLOCK_DRIFT_STEPS; drift++) {
    const step = currentStep + drift;
    const expected = generateTotpCode(secret, step);
    // timingSafeEqual: comparing takes the same time whether 0 or 5 digits match,
    // so an attacker cannot guess the code digit by digit by measuring response time.
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) {
      return step;
    }
  }
  return null;
}

// The link inside the QR code. Authenticator apps read it to add the account.
// Format: https://github.com/google/google-authenticator/wiki/Key-Uri-Format
export function buildOtpAuthUrl(secret: string, accountName: string, issuer = 'WeMeet'): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
