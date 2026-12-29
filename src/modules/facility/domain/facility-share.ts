export const maxShareMinutes = 525600;

export class FacilityShareError extends Error {
  constructor(readonly reason: 'invalid' | 'not-found' | 'expired') {
    super(reason);
  }
}

export function shareExpiry(durationMinutes: unknown, now: Date) {
  if (durationMinutes === null) return null;
  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > maxShareMinutes
  ) {
    throw new FacilityShareError('invalid');
  }
  return new Date(now.getTime() + durationMinutes * 60_000);
}

export function shareLinkState(
  link: { revokedAt: Date | null; expiresAt: Date | null },
  now: Date,
) {
  if (link.revokedAt) return 'revoked';
  if (link.expiresAt && link.expiresAt <= now) return 'expired';
  return 'active';
}

export function isShareToken(token: unknown): token is string {
  return (
    typeof token === 'string' &&
    token.length === 43 &&
    !/[^A-Za-z0-9_-]/.test(token)
  );
}
