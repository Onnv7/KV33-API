import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  AccountError,
  type AccountRecord,
  type AccountStore,
} from './account-port';
import { AccountService } from './account-service';

const account: AccountRecord & { password: string } = {
  id: 'target',
  username: 'officer',
  password: 'secret',
  role: { name: Role.INSPECTION_OFFICER },
  profile: {
    firstName: 'An',
    lastName: 'Nguyễn',
    email: 'officer@example.com',
    phoneNumber: null,
    rank: 'Trung úy',
    birthDate: '1990-01-01',
  },
  status: AccountStatus.ACTIVE,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

function setup() {
  const store = {
    checkImport: jest.fn(),
    importRows: jest.fn(),
    page: jest.fn<
      ReturnType<AccountStore['page']>,
      Parameters<AccountStore['page']>
    >(),
    byId: jest.fn<
      ReturnType<AccountStore['byId']>,
      Parameters<AccountStore['byId']>
    >(),
    change: jest.fn<
      ReturnType<AccountStore['change']>,
      Parameters<AccountStore['change']>
    >(),
  };
  return { store, service: new AccountService(store) };
}

it('passes filters to the store and returns paginated account summaries', async () => {
  const { service, store } = setup();
  store.page.mockResolvedValue([[account], 21]);
  const filters = {
    keyword: 'Nguyễn An_%',
    role: Role.INSPECTION_OFFICER,
    status: AccountStatus.ACTIVE,
  };
  await expect(
    service.getAllAccounts({ page: 3, pageSize: 10, ...filters }),
  ).resolves.toEqual({
    totalItems: 21,
    totalPages: 3,
    accountList: [
      {
        id: 'target',
        username: 'officer',
        role: Role.INSPECTION_OFFICER,
        firstName: 'An',
        lastName: 'Nguyễn',
        email: 'officer@example.com',
        phoneNumber: null,
        rank: 'Trung úy',
        status: AccountStatus.ACTIVE,
        createdAt: account.createdAt,
      },
    ],
  });
  expect(store.page).toHaveBeenCalledWith(20, 10, filters);
});

it('returns an empty list and count for an empty result', async () => {
  const { service, store } = setup();
  store.page.mockResolvedValue([[], 0]);
  await expect(
    service.getAllAccounts({ page: 1, pageSize: 20 }),
  ).resolves.toEqual({
    totalItems: 0,
    totalPages: 0,
    accountList: [],
  });
});

it('returns the birth date on the account details endpoint', async () => {
  const { service, store } = setup();
  store.byId.mockResolvedValue(account);
  await expect(service.getAccountById(account.id)).resolves.toMatchObject({
    id: account.id,
    birthDate: '1990-01-01',
  });
});

it('sends profile details and role as one change with the actor id', async () => {
  const { service, store } = setup();
  const profile = { firstName: 'An', lastName: 'Nguyễn', email: null };
  await service.updateAccount('administrator', account.id, {
    ...profile,
    role: Role.DEPUTY,
  });
  expect(store.change).toHaveBeenCalledWith('administrator', account.id, {
    profile,
    role: Role.DEPUTY,
  });
});

it('sends the actor id with status changes and propagates protection failures', async () => {
  const { service, store } = setup();
  const failure = new AccountError('lastActiveAdmin');
  store.change.mockRejectedValue(failure);
  const change = { status: AccountStatus.INACTIVE };
  await expect(
    service.updateAccountStatus('administrator', account.id, change),
  ).rejects.toBe(failure);
  expect(store.change).toHaveBeenCalledWith(
    'administrator',
    account.id,
    change,
  );
});

it('reports missing accounts on read and update', async () => {
  const { service, store } = setup();
  store.byId.mockResolvedValue(null);
  store.change.mockRejectedValue(new AccountError('missing'));
  await expect(service.getAccountById('missing')).rejects.toMatchObject({
    reason: 'missing',
  });
  await expect(
    service.updateAccountStatus('administrator', 'missing', {
      status: AccountStatus.ACTIVE,
    }),
  ).rejects.toMatchObject({ reason: 'missing' });
});
