import { Role } from '../constant/enum.constant';

export type LastUpdate = { by: string | null; at: string };
type Editor = { profile?: { firstName: string; lastName: string } };

export function fullName(account?: Editor | null) {
  const profile = account?.profile;
  return profile
    ? [profile.firstName, profile.lastName].join(' ').trim() || null
    : null;
}

export function lastUpdateOf(row: {
  editedBy?: Editor | null;
  updatedAt: Date;
}): LastUpdate {
  return { by: fullName(row.editedBy), at: row.updatedAt.toISOString() };
}

export function adminUpdate(roles: string[], lastUpdate: LastUpdate) {
  return roles.includes(Role.ADMIN) ? { lastUpdate } : {};
}
