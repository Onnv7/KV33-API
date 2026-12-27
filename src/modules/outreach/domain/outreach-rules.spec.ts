import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  canReadOutreach,
  canWriteOutreach,
  editOutreachFailure,
  normalizeOrganisation,
  normalizeWard,
  resolveOfficerId,
  saveOutreachFailure,
  validOutreachOfficer,
} from './outreach-rules';

const today = '2026-12-27';
const yesterday = '2026-12-26';
const open = { today, isOpen: true };
const closed = { today, isOpen: false };
const admin = { id: 'admin', role: Role.ADMIN };
const mine = { day: today, officerId: 'officer' };

it.each([
  [Role.ADMIN, true, true],
  [Role.LEADER, true, false],
  [Role.DEPUTY, true, false],
  [Role.INSPECTION_OFFICER, true, true],
  [Role.FIREFIGHTING_OFFICER, true, true],
  [null, false, false],
])('checks access for %s', (role, reader, writer) => {
  const actor = { id: 'user', role };
  expect(canReadOutreach(actor)).toBe(reader);
  expect(canWriteOutreach(actor)).toBe(writer);
});

it.each([Role.INSPECTION_OFFICER, Role.FIREFIGHTING_OFFICER])(
  'restricts %s to their own rows today while open',
  (role) => {
    const actor = { id: mine.officerId, role };
    expect(saveOutreachFailure(actor, { day: today }, null, open)).toBeNull();
    expect(saveOutreachFailure(actor, { day: today }, mine, open)).toBeNull();
    expect(saveOutreachFailure(actor, { day: today }, null, closed)).toBe(
      'locked',
    );
    expect(saveOutreachFailure(actor, { day: yesterday }, null, open)).toBe(
      'locked',
    );
    expect(saveOutreachFailure(actor, { day: yesterday }, mine, open)).toBe(
      'locked',
    );
    expect(
      saveOutreachFailure(
        actor,
        { day: today, officerId: 'other' },
        mine,
        open,
      ),
    ).toBe('forbidden');
    expect(
      saveOutreachFailure(
        actor,
        { day: today },
        { ...mine, officerId: 'other' },
        open,
      ),
    ).toBe('forbidden');
    expect(editOutreachFailure(actor, mine, closed)).toBe('locked');
    expect(editOutreachFailure(actor, { ...mine, day: yesterday }, open)).toBe(
      'locked',
    );
    expect(
      editOutreachFailure(actor, { ...mine, officerId: 'other' }, open),
    ).toBe('forbidden');
    expect(editOutreachFailure(actor, { ...mine, officerId: null }, open)).toBe(
      'forbidden',
    );
    expect(resolveOfficerId(actor, undefined, mine)).toBe(actor.id);
  },
);

it('allows an administrator to assign officers and edit historical rows after hours', () => {
  const row = { ...mine, day: yesterday };
  expect(
    saveOutreachFailure(
      admin,
      { day: yesterday, officerId: 'other' },
      row,
      closed,
    ),
  ).toBeNull();
  expect(editOutreachFailure(admin, row, closed)).toBeNull();
  expect(resolveOfficerId(admin, 'other', row)).toBe('other');
  expect(resolveOfficerId(admin, undefined, row)).toBe(row.officerId);
  expect(resolveOfficerId(admin, undefined, null)).toBe(admin.id);
  expect(
    validOutreachOfficer({
      status: AccountStatus.ACTIVE,
      role: Role.FIREFIGHTING_OFFICER,
    }),
  ).toBe(true);
  expect(
    validOutreachOfficer({ status: AccountStatus.ACTIVE, role: Role.DEPUTY }),
  ).toBe(false);
  expect(
    validOutreachOfficer({
      status: AccountStatus.INACTIVE,
      role: Role.INSPECTION_OFFICER,
    }),
  ).toBe(false);
  expect(validOutreachOfficer(null)).toBe(false);
});

it.each(['2026-02-29', '2026-04-31', '2026-12-28', '2026-1-01', '', undefined])(
  'rejects invalid or future date %s',
  (day) => {
    expect(saveOutreachFailure(admin, { day }, null, closed)).toBe('invalid');
  },
);

it('accepts a valid leap day', () => {
  expect(
    saveOutreachFailure(admin, { day: '2024-02-29' }, null, closed),
  ).toBeNull();
});

it('takes the facility name or normalizes a required free-text name using current field rules', () => {
  const rules = {
    fields: { organisationName: { maxLength: 5, required: false } },
  };
  expect(normalizeOrganisation('Ignored', 'Linked facility', rules)).toBe(
    'Linked facility',
  );
  expect(normalizeOrganisation('  Acme  ', null, rules)).toBe('Acme');
  expect(normalizeOrganisation('   ', null, rules)).toBeNull();
  expect(normalizeOrganisation(undefined, null, rules)).toBeNull();
  expect(normalizeOrganisation('Longer', null, rules)).toBeNull();
  expect(normalizeOrganisation('a'.repeat(256), null, {})).toBeNull();
});

it('normalizes ward and rejects invalid types and overlong values', () => {
  expect(normalizeWard('  Ward 1  ')).toBe('Ward 1');
  expect(normalizeWard('  ')).toBeNull();
  expect(normalizeWard(null)).toBeNull();
  expect(normalizeWard(undefined)).toBeNull();
  expect(normalizeWard(4)).toBeUndefined();
  expect(normalizeWard('a'.repeat(101))).toBeUndefined();
});
