import { AccountEntity } from '../../../database/entities/account.entity';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import type { AccountRepository } from './account.repository';
import { TypeOrmAccountStore } from './typeorm-account-store';

it('creates active accounts requiring a password change and preserves existing status', async () => {
  const existing = {
    id: 'existing-id',
    username: 'existing',
    role: { name: Role.LEADER },
    status: AccountStatus.INACTIVE,
    profile: { id: 'profile' },
  };
  const query = {
    innerJoin: jest.fn(),
    leftJoinAndSelect: jest.fn(),
    where: jest.fn(),
    orderBy: jest.fn(),
    setLock: jest.fn(),
    getMany: jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([existing]),
  };
  query.innerJoin.mockReturnValue(query);
  query.leftJoinAndSelect.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.setLock.mockReturnValue(query);
  const accounts = {
    createQueryBuilder: jest.fn().mockReturnValue(query),
    create: jest.fn((value: object) => value),
    save: jest.fn(),
  };
  const profiles = {
    create: jest.fn((value: object) => value),
    update: jest.fn(),
  };
  const manager = {
    getRepository: jest.fn((entity) =>
      entity === AccountEntity ? accounts : profiles,
    ),
    findOneByOrFail: jest.fn().mockResolvedValue({ name: Role.LEADER }),
  };
  const repository = {
    manager: {
      transaction: jest.fn(
        (
          _isolation: string,
          callback: (value: typeof manager) => Promise<unknown>,
        ) => callback(manager),
      ),
    },
  };
  const store = new TypeOrmAccountStore(
    repository as unknown as AccountRepository,
  );
  await expect(
    store.importRows(
      'actor',
      [
        {
          username: 'new.user',
          rank: 'Đại úy',
          firstName: 'An',
          lastName: 'Nguyen',
          role: Role.LEADER,
        },
        { username: 'existing', role: Role.LEADER },
      ],
      () => Promise.resolve('hash'),
    ),
  ).resolves.toEqual({ created: 1, updated: 1 });
  expect(accounts.create).toHaveBeenCalledWith(
    expect.objectContaining({
      status: AccountStatus.ACTIVE,
      mustChangePassword: true,
      password: 'hash',
    }),
  );
  expect(existing.status).toBe(AccountStatus.INACTIVE);
});
