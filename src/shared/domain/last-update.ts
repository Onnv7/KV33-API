import { Role } from './enums';

export type LastUpdate = { by: string | null; at: string };
type Editor = { profile?: { firstName: string; lastName: string } };

export function fullName(account?: Editor | null) {
  const profile = account?.profile;
  return profile
    ? [profile.lastName, profile.firstName].join(' ').trim() || null
    : null;
}

export function lastUpdateOf(row: {
  editedBy?: Editor | null;
  updatedAt: Date;
}): LastUpdate {
  return { by: fullName(row.editedBy), at: row.updatedAt.toISOString() };
}

export function adminUpdate(role: Role | null, lastUpdate: LastUpdate) {
  return role === Role.ADMIN ? { lastUpdate } : {};
}
