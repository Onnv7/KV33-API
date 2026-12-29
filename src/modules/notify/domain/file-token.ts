import { createHmac, timingSafeEqual } from 'node:crypto';

const lifetime = 48 * 60 * 60 * 1000;

function signature(payload: string, secret: string) {
  return createHmac('sha256', secret)
    .update('notify-file:' + payload)
    .digest();
}

export function createFileToken(reportId: string, secret: string, now: Date) {
  const payload = Buffer.from(
    JSON.stringify({ reportId, exp: now.getTime() + lifetime }),
  ).toString('base64url');
  return `${payload}.${signature(payload, secret).toString('base64url')}`;
}

export function readFileToken(token: string, secret: string, now: Date) {
  if (token.length > 2048 || !/^[a-z0-9_-]+\.[a-z0-9_-]{43}$/i.test(token))
    return null;
  const [payload, encoded] = token.split('.');
  const actual = Buffer.from(encoded, 'base64url');
  const expected = signature(payload, secret);
  if (
    actual.toString('base64url') !== encoded ||
    !timingSafeEqual(actual, expected)
  )
    return null;
  try {
    const data: unknown = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );
    if (
      data &&
      typeof data === 'object' &&
      'reportId' in data &&
      'exp' in data &&
      typeof data.reportId === 'string' &&
      data.reportId &&
      typeof data.exp === 'number' &&
      Number.isSafeInteger(data.exp) &&
      data.exp > now.getTime()
    ) {
      return data.reportId;
    }
    return null;
  } catch {
    return null;
  }
}
