import { Role } from '../../../shared/domain/enums';
import { pickSingleRole } from './single-role';

describe('pickSingleRole', () => {
  it('keeps the primary account as admin whatever roles it had', () => {
    expect(pickSingleRole('nva6112002', Object.values(Role))).toBe(Role.ADMIN);
    expect(pickSingleRole('nva6112002', [])).toBe(Role.ADMIN);
  });

  it('keeps a role that was already the only one', () => {
    for (const role of Object.values(Role))
      expect(pickSingleRole('someone', [role])).toBe(role);
  });

  it('keeps the highest working role when an account had several', () => {
    expect(pickSingleRole('someone', [Role.ADMIN, Role.LEADER])).toBe(
      Role.LEADER,
    );
    expect(
      pickSingleRole('someone', [Role.INSPECTION_OFFICER, Role.DEPUTY]),
    ).toBe(Role.DEPUTY);
  });

  it('leaves an account without roles unassigned', () => {
    expect(pickSingleRole('someone', [])).toBeNull();
  });
});
