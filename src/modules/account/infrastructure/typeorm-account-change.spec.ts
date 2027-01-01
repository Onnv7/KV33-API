import { QueryFailedError } from 'typeorm';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import { PRIMARY_ADMIN_USERNAME } from '../domain/primary-admin';
import type { AccountRepository } from './account.repository';
import { TypeOrmAccountStore } from './typeorm-account-store';

function setup(username = 'officer', taken = false) {
  const target = {
    id: 'target',
    username,
    role: { name: Role.INSPECTION_OFFICER },
    status: AccountStatus.ACTIVE,
    profile: { id: 'profile' },
  };
  const query = {
    subQuery: jest.fn(),
    select: jest.fn(),
    from: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    setLock: jest.fn(),
    getQuery: jest.fn(() => '(roles)'),
    getMany: jest.fn().mockResolvedValue([{ id: 'admin' }]),
  };
  for (const key of [
    'subQuery',
    'select',
    'from',
    'where',
    'andWhere',
    'orderBy',
    'setLock',
  ] as const)
    query[key].mockReturnValue(query);
  const accounts = {
    createQueryBuilder: jest.fn(() => query),
    findOne: jest.fn().mockResolvedValue(target),
    exists: jest.fn().mockResolvedValue(taken),
    update: jest.fn(),
  };
  const manager = {
    getRepository: jest.fn((entity: { name: string }) =>
      entity.name === 'ProfileEntity' ? { update: jest.fn() } : accounts,
    ),
    findOneByOrFail: jest.fn(),
  };
  const repository = {
    target: { name: 'AccountEntity' },
    manager: {
      transaction: jest.fn(
        (_level: string, work: (m: typeof manager) => Promise<void>) =>
          work(manager),
      ),
    },
  } as unknown as AccountRepository;
  return { store: new TypeOrmAccountStore(repository), accounts };
}

it('renames an account to a free username', async () => {
  const { store, accounts } = setup();
  await store.change('admin', 'target', { username: 'new.name' });
  expect(accounts.update).toHaveBeenCalledWith(
    'target',
    expect.objectContaining({ username: 'new.name' }),
  );
});

it('rejects a username used by another account', async () => {
  const { store, accounts } = setup('officer', true);
  await expect(
    store.change('admin', 'target', { username: 'taken' }),
  ).rejects.toMatchObject({ reason: 'usernameTaken' });
  expect(accounts.update).not.toHaveBeenCalled();
});

it('refuses to rename the primary administrator', async () => {
  const { store, accounts } = setup(PRIMARY_ADMIN_USERNAME);
  await expect(
    store.change('admin', 'target', { username: 'other' }),
  ).rejects.toMatchObject({ reason: 'primaryAdminProtected' });
  expect(accounts.update).not.toHaveBeenCalled();
});

it('leaves the username alone when it is unchanged', async () => {
  const { store, accounts } = setup();
  await store.change('admin', 'target', { username: 'officer' });
  expect(accounts.exists).not.toHaveBeenCalled();
  expect(accounts.update).not.toHaveBeenCalled();
});

it('reports a duplicate key race as a taken username', async () => {
  const { store, accounts } = setup();
  accounts.update.mockRejectedValue(
    new QueryFailedError('UPDATE', [], { code: 'ER_DUP_ENTRY' } as never),
  );
  await expect(
    store.change('admin', 'target', { username: 'new.name' }),
  ).rejects.toMatchObject({ reason: 'usernameTaken' });
});
