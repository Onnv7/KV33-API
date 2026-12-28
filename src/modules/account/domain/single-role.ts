import { Role } from '../../../shared/domain/enums';
import { PRIMARY_ADMIN_USERNAME } from './primary-admin';

const rolesByRank = [
  Role.LEADER,
  Role.DEPUTY,
  Role.INSPECTION_OFFICER,
  Role.FIREFIGHTING_OFFICER,
  Role.ADMIN,
];

export function pickSingleRole(username: string, roles: Role[]): Role | null {
  if (username === PRIMARY_ADMIN_USERNAME) return Role.ADMIN;
  return rolesByRank.find((role) => roles.includes(role)) ?? null;
}
