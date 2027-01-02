import { Role } from '../../../shared/domain/enums';
import {
  assertTransferAction,
  assertTransferOwners,
  groupByOwner,
} from './facility-transfer';
import { parseTransfer } from '../application/facility-transfer-service';

const admin = { id: 'admin', role: Role.ADMIN };
const officer = { id: 'a', role: Role.INSPECTION_OFFICER };
const owners = new Map([
  ['f1', 'a'],
  ['f2', 'a'],
  ['f3', 'b'],
]);

describe('assertTransferOwners', () => {
  it('lets officers move only their own facilities', () => {
    expect(() =>
      assertTransferOwners(officer, owners, ['f1', 'f2'], 'c'),
    ).not.toThrow();
    expect(() => assertTransferOwners(officer, owners, ['f3'], 'c')).toThrow(
      'forbidden',
    );
  });

  it('lets admins move facilities of several officers', () => {
    expect(() =>
      assertTransferOwners(admin, owners, ['f1', 'f3'], 'c'),
    ).not.toThrow();
    expect(groupByOwner(owners, ['f1', 'f3', 'f2'])).toEqual(
      new Map([
        ['a', ['f1', 'f2']],
        ['b', ['f3']],
      ]),
    );
  });

  it('rejects facilities outside the batch or already with the receiver', () => {
    expect(() => assertTransferOwners(admin, owners, ['x'], 'c')).toThrow(
      'invalid',
    );
    expect(() => assertTransferOwners(admin, owners, ['f3'], 'b')).toThrow(
      'invalid',
    );
  });
});

describe('assertTransferAction', () => {
  const pending = {
    status: 'PENDING' as const,
    fromAccountId: 'a',
    toAccountId: 'b',
  };

  it('lets the receiver accept or reject and the sender cancel', () => {
    const receiver = { id: 'b', role: Role.INSPECTION_OFFICER };
    expect(() =>
      assertTransferAction(receiver, pending, 'accept'),
    ).not.toThrow();
    expect(() =>
      assertTransferAction(receiver, pending, 'reject'),
    ).not.toThrow();
    expect(() => assertTransferAction(receiver, pending, 'cancel')).toThrow(
      'forbidden',
    );
    expect(() =>
      assertTransferAction(officer, pending, 'cancel'),
    ).not.toThrow();
    expect(() => assertTransferAction(officer, pending, 'accept')).toThrow(
      'forbidden',
    );
    expect(() => assertTransferAction(admin, pending, 'accept')).not.toThrow();
  });

  it('refuses decided transfers', () => {
    expect(() =>
      assertTransferAction(admin, { ...pending, status: 'ACCEPTED' }, 'reject'),
    ).toThrow('conflict');
  });
});

describe('parseTransfer', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const to = '22222222-2222-4222-8222-222222222222';

  it('dedupes facility ids and trims the note', () => {
    expect(
      parseTransfer({ facilityIds: [id, id], toAccountId: to, note: '  x ' }),
    ).toEqual({ facilityIds: [id], toAccountId: to, note: 'x' });
  });

  it('rejects empty or malformed input', () => {
    expect(() => parseTransfer({ facilityIds: [], toAccountId: to })).toThrow();
    expect(() =>
      parseTransfer({ facilityIds: ['x'], toAccountId: to }),
    ).toThrow();
    expect(() =>
      parseTransfer({ facilityIds: [id], toAccountId: 'x' }),
    ).toThrow();
    expect(() => parseTransfer(null)).toThrow();
  });
});
