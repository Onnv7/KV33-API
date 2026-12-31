import { Role } from '../../../shared/domain/enums';
import { validateImportRow } from './account-import-validation';
import { AccountService } from '../application/account-service';
import { normalizeImportRow } from '../application/account-import';
import type { AccountStore } from '../application/account-port';

const row = {
  username: 'new.user',
  firstName: 'An',
  lastName: 'Nguyen',
  rank: 'Đại úy',
  role: Role.ADMIN,
};

it('validates new and partial existing accounts using account rules', () => {
  expect(validateImportRow(row, true)).toBeUndefined();
  expect(validateImportRow({ username: 'existing' }, false)).toBeUndefined();
  expect(validateImportRow({ ...row, rank: undefined }, true)).toContain(
    'Cấp bậc là bắt buộc',
  );
  expect(validateImportRow({ ...row, rank: '' }, true)).toBeTruthy();
  expect(
    validateImportRow({ ...row, role: 'invalid' as Role }, true),
  ).toBeTruthy();
  expect(validateImportRow({ ...row, email: 'invalid' }, true)).toBeTruthy();
  expect(
    validateImportRow({ ...row, birthDate: '2024-02-30' }, true),
  ).toBeTruthy();
  expect(validateImportRow({ ...row, rank: 'Đại úy' }, true)).toBeUndefined();
  expect(
    validateImportRow({ ...row, rank: 'x'.repeat(51) }, true),
  ).toBeTruthy();
});

it('keeps the rank when normalizing an import row', () => {
  expect(normalizeImportRow({ ...row, rank: 'Thiếu tá' })).toMatchObject({
    rank: 'Thiếu tá',
  });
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
