import { AccountService } from './account-service';
import { AccountStatus } from '../../../shared/domain/enums';
const store = { page: jest.fn(), byId: jest.fn(), setStatus: jest.fn() };
const service = new AccountService(store);
it('pages accounts without exposing passwords', async () => {
  store.page.mockResolvedValue([
    [
      {
        id: 'a',
        password: 'secret',
        profile: { firstName: 'A' },
        roles: [{ name: 'admin' }],
      },
    ],
    21,
  ]);
  const result = await service.getAllAccounts({ page: 3, pageSize: 10 });
  expect(store.page).toHaveBeenCalledWith(20, 10);
  expect(result).toEqual({
    totalPages: 3,
    accountList: [{ id: 'a', firstName: 'A', roles: ['admin'] }],
  });
});
it('reports missing accounts on read and status change', async () => {
  await expect(service.getAccountById('a')).rejects.toMatchObject({
    reason: 'missing',
  });
  await expect(
    service.updateAccountStatus('a', { status: AccountStatus.ACTIVE }),
  ).rejects.toMatchObject({ reason: 'missing' });
});
