import jwt from 'jsonwebtoken';
import { createAccessToken, readAccessToken, readUserIdFromAccessToken } from './tokens';

describe('access tokens', () => {
  beforeAll(() => {
    process.env.ACCESS_TOKEN_SECRET = 'test-secret';
  });

  it('reads a token we signed', () => {
    const token = createAccessToken('user-1');
    expect(readAccessToken(token)?.userId).toBe('user-1');
  });

  it('rejects a token signed with another algorithm, even with the right secret', () => {
    const token = jwt.sign({ sub: 'user-1' }, 'test-secret', { algorithm: 'HS512' });
    expect(readUserIdFromAccessToken(token)).toBeNull();
  });

  it('rejects an unsigned token (alg "none")', () => {
    const token = jwt.sign({ sub: 'user-1' }, '', { algorithm: 'none' });
    expect(readUserIdFromAccessToken(token)).toBeNull();
  });
});
