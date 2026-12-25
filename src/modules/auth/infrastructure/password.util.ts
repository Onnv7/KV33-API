import { randomBytes } from 'crypto';

export function generateRandomPassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

  const bytes = randomBytes(length);

  return Array.from(bytes)
    .map((byte) => chars[byte % chars.length])
    .join('');
}
