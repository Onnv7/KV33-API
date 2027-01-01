import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  checkAdminPasswordReset,
  checkAdminProtection,
  checkUsernameChange,
} from './account-rules';
import { PRIMARY_ADMIN_USERNAME } from './primary-admin';

const admin = {
  id: 'admin',
  username: 'administrator',
  role: Role.ADMIN,
  status: AccountStatus.ACTIVE,
};
const primary = { ...admin, id: 'primary', username: PRIMARY_ADMIN_USERNAME };

describe('checkAdminProtection', () => {
  it('blocks an administrator from locking themselves or changing their role', () => {
    expect(
      checkAdminProtection(
        admin.id,
        admin,
        { status: AccountStatus.INACTIVE },
        1,
      ),
    ).toBe('selfAdminChange');
    expect(
      checkAdminProtection(admin.id, admin, { role: Role.LEADER }, 1),
    ).toBe('selfAdminChange');
  });

  it('blocks locking or changing the role of the primary administrator', () => {
    expect(
      checkAdminProtection(
        admin.id,
        primary,
        { status: AccountStatus.INACTIVE },
        1,
      ),
    ).toBe('primaryAdminProtected');
    expect(
      checkAdminProtection(admin.id, primary, { role: Role.LEADER }, 1),
    ).toBe('primaryAdminProtected');
    expect(
      checkAdminProtection(
        primary.id,
        primary,
        { status: AccountStatus.INACTIVE },
        1,
      ),
    ).toBe('primaryAdminProtected');
  });

  it('allows only the primary administrator to reset their own password', () => {
    expect(checkAdminPasswordReset(admin.id, primary)).toBe(
      'primaryAdminProtected',
    );
    expect(checkAdminPasswordReset(primary.id, primary)).toBeNull();
    expect(checkAdminPasswordReset(primary.id, admin)).toBeNull();
  });

  it('prevents removing the last active administrator by either field', () => {
    expect(
      checkAdminProtection(
        'actor',
        admin,
        { status: AccountStatus.INACTIVE },
        0,
      ),
    ).toBe('lastActiveAdmin');
    expect(checkAdminProtection('actor', admin, { role: Role.LEADER }, 0)).toBe(
      'lastActiveAdmin',
    );
  });

  it('counts the target with both requested changes applied', () => {
    const inactive = { ...admin, role: null, status: AccountStatus.INACTIVE };
    expect(
      checkAdminProtection('actor', inactive, { role: Role.ADMIN }, 0),
    ).toBe('lastActiveAdmin');
    expect(
      checkAdminProtection(
        'actor',
        inactive,
        { role: Role.ADMIN, status: AccountStatus.ACTIVE },
        0,
      ),
    ).toBeNull();
  });

  it('allows changes when another active administrator remains', () => {
    expect(
      checkAdminProtection(
        'actor',
        admin,
        { role: Role.LEADER, status: AccountStatus.INACTIVE },
        1,
      ),
    ).toBeNull();
  });

  it('allows retaining the same role while editing account details', () => {
    expect(
      checkAdminProtection(admin.id, admin, { role: Role.ADMIN }, 0),
    ).toBeNull();
    expect(
      checkAdminProtection(admin.id, primary, { role: Role.ADMIN }, 0),
    ).toBeNull();
  });
});

describe('checkUsernameChange', () => {
  it('allows renaming an ordinary account', () => {
    expect(checkUsernameChange(admin, 'new.name')).toBeNull();
  });

  it('protects the primary administrator username', () => {
    expect(checkUsernameChange(primary, 'other')).toBe('primaryAdminProtected');
    expect(checkUsernameChange(primary, PRIMARY_ADMIN_USERNAME)).toBeNull();
  });

  it('keeps the primary administrator username from being taken', () => {
    expect(
      checkUsernameChange(admin, PRIMARY_ADMIN_USERNAME.toUpperCase()),
    ).toBe('usernameTaken');
  });
});
