import {
  base32Decode,
  base32Encode,
  buildOtpAuthUrl,
  findTotpTimeStep,
  generateTotpCode,
  generateTotpSecret,
  getTimeStep,
} from './totp';

const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('totp', () => {
  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
  ])('matches the RFC 6238 SHA-1 vector at %i seconds', (seconds, expected) => {
    expect(generateTotpCode(RFC_SECRET, getTimeStep(seconds * 1000), 8)).toBe(expected);
  });

  it('round-trips base32', () => {
    const data = Buffer.from('hello two-factor');
    expect(base32Decode(base32Encode(data)).equals(data)).toBe(true);
  });

  it('accepts the current and adjacent codes but rejects older ones', () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const step = getTimeStep(now);
    expect(findTotpTimeStep(secret, generateTotpCode(secret, step), now)).toBe(step);
    expect(findTotpTimeStep(secret, generateTotpCode(secret, step - 1), now)).toBe(step - 1);
    expect(findTotpTimeStep(secret, generateTotpCode(secret, step - 5), now)).toBeNull();
    expect(findTotpTimeStep(secret, 'abcdef', now)).toBeNull();
  });

  it('builds an otpauth URL', () => {
    const url = buildOtpAuthUrl('ABC', 'user@example.com');
    expect(url.startsWith('otpauth://totp/')).toBe(true);
    expect(url).toContain('secret=ABC');
  });
});
