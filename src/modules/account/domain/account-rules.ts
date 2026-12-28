import { AccountStatus, Role } from '../../../shared/domain/enums';
import { PRIMARY_ADMIN_USERNAME } from './primary-admin';

export type AdminProtectionFailure =
  'selfAdminChange' | 'primaryAdminProtected' | 'lastActiveAdmin';

export interface AccountChangeTarget {
  id: string;
  username: string;
  role: Role | null;
  status: AccountStatus;
}

export interface RoleOrStatusChange {
  role?: Role;
  status?: AccountStatus;
}

export function checkAdminProtection(
  actorId: string,
  target: AccountChangeTarget,
  change: RoleOrStatusChange,
  otherActiveAdmins: number,
): AdminProtectionFailure | null {
  const role = change.role ?? target.role;
  const status = change.status ?? target.status;
  const changesRole = role !== target.role;
  const locksAccount = change.status === AccountStatus.INACTIVE;

  if (locksAccount || changesRole) {
    if (target.username === PRIMARY_ADMIN_USERNAME) {
      return 'primaryAdminProtected';
    }
    if (actorId === target.id && target.role === Role.ADMIN) {
      return 'selfAdminChange';
    }
  }

  if (
    otherActiveAdmins === 0 &&
    (role !== Role.ADMIN || status !== AccountStatus.ACTIVE)
  ) {
    return 'lastActiveAdmin';
  }
  return null;
}

export function checkAdminPasswordReset(
  actorId: string,
  target: Pick<AccountChangeTarget, 'id' | 'username'>,
): 'primaryAdminProtected' | null {
  return target.username === PRIMARY_ADMIN_USERNAME && actorId !== target.id
    ? 'primaryAdminProtected'
    : null;
}
