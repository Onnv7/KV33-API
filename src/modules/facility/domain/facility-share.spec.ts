import {
  isShareToken,
  maxShareMinutes,
  shareExpiry,
  shareLinkState,
} from './facility-share';

const now = new Date('2026-12-29T00:00:00.000Z');

it('keeps a permanent link without an expiry', () => {
  expect(shareExpiry(null, now)).toBeNull();
});

it.each([
  [1, '2026-12-29T00:01:00.000Z'],
  [60, '2026-12-29T01:00:00.000Z'],
  [maxShareMinutes, '2027-12-29T00:00:00.000Z'],
])('expires a link %s minutes later', (minutes, expected) => {
  expect(shareExpiry(minutes, now)?.toISOString()).toBe(expected);
});

it.each([undefined, 0, -1, 1.5, maxShareMinutes + 1, '60', NaN, {}])(
  'rejects the duration %p',
  (value) => {
    expect(() => shareExpiry(value, now)).toThrow('invalid');
  },
);

it.each([
  [{ revokedAt: null, expiresAt: null }, 'active'],
  [{ revokedAt: null, expiresAt: new Date(now.getTime() + 1) }, 'active'],
  [{ revokedAt: null, expiresAt: now }, 'expired'],
  [{ revokedAt: now, expiresAt: null }, 'revoked'],
  [{ revokedAt: now, expiresAt: now }, 'revoked'],
])('classifies the link %p as %s', (link, state) => {
  expect(shareLinkState(link, now)).toBe(state);
});

it('accepts only 43 base64url characters as a token', () => {
  expect(isShareToken('a'.repeat(41) + '-_')).toBe(true);
  for (const value of ['a'.repeat(42), 'a'.repeat(44), 'a'.repeat(42) + '=', 1])
    expect(isShareToken(value)).toBe(false);
});
