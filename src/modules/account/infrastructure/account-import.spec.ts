import { AccountStatus, Role } from '../../../shared/domain/enums';
import { validateImportRow } from './account-import-validation';
import { AccountService } from '../application/account-service';
import type { AccountStore } from '../application/account-port';

const row = {
  username: 'new.user',
  firstName: 'An',
  lastName: 'Nguyen',
  role: Role.ADMIN,
};

it('validates new and partial existing accounts using account rules', () => {
  expect(validateImportRow(row, true)).toBeUndefined();
  expect(
    validateImportRow(
      { username: 'existing', status: AccountStatus.INACTIVE },
      false,
    ),
  ).toBeUndefined();
  expect(
    validateImportRow({ ...row, role: 'invalid' as Role }, true),
  ).toBeTruthy();
  expect(validateImportRow({ ...row, email: 'invalid' }, true)).toBeTruthy();
  expect(
    validateImportRow({ ...row, birthDate: '2024-02-30' }, true),
  ).toBeTruthy();
});

it('rejects per-row errors before applying any changes', async () => {
  const store = {
    checkImport: jest.fn().mockResolvedValue([
      { row: 2, action: 'create', error: 'Duplicate username' },
      { row: 3, action: 'create', error: 'Duplicate username' },
    ]),
    importRows: jest.fn(),
  };
  const service = new AccountService(store as unknown as AccountStore, {
    hashDefault: jest.fn(),
  });
  await expect(
    service.importAccounts('actor', [row, row]),
  ).rejects.toMatchObject({
    errors: [
      { row: 2, message: 'Duplicate username' },
      { row: 3, message: 'Duplicate username' },
    ],
  });
  expect(store.importRows).not.toHaveBeenCalled();
});

it('passes valid rows and default password hashing to the transaction', async () => {
  const store = {
    checkImport: jest.fn().mockResolvedValue([
      { row: 2, action: 'create' },
      { row: 3, action: 'update' },
    ]),
    importRows: jest.fn().mockResolvedValue({ created: 1, updated: 1 }),
  };
  const passwords = { hashDefault: jest.fn().mockResolvedValue('hashed') };
  const service = new AccountService(
    store as unknown as AccountStore,
    passwords,
  );
  await expect(
    service.importAccounts('actor', [row, { username: 'existing', email: '' }]),
  ).resolves.toEqual({ created: 1, updated: 1 });
  expect(store.importRows).toHaveBeenCalledWith(
    'actor',
    [row, { username: 'existing' }],
    expect.any(Function),
  );
});
