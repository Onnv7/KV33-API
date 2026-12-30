import { AccountStatus, Role } from '../../../shared/domain/enums';
import { TypeOrmAuthStore } from './typeorm-auth-store';
import type { AccountRepository } from '../../account/infrastructure/account.repository';
import type { RoleRepository } from '../../account/infrastructure/role.repository';

it('sets the flag on creation and reset and clears it when changing the password', async () => {
  const accounts = {
    create: jest.fn((value: object) => value),
    save: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const roles = {
    findOneByOrFail: jest.fn().mockResolvedValue({ name: Role.ADMIN }),
  };
  const store = new TypeOrmAuthStore(
    accounts as unknown as AccountRepository,
    roles as unknown as RoleRepository,
  );
  await store.create({
    username: 'user',
    password: 'hash',
    role: Role.ADMIN,
    profile: { firstName: 'A', lastName: 'B' },
  });
  expect(accounts.create).toHaveBeenCalledWith(
    expect.objectContaining({ mustChangePassword: true }),
  );
  await store.reset('id', 'default');
  expect(accounts.update).toHaveBeenCalledWith(
    { id: 'id' },
    { password: 'default', mustChangePassword: true },
  );
  await store.changePassword('id', 'old', 'new');
  expect(accounts.update).toHaveBeenCalledWith(
    { id: 'id', status: AccountStatus.ACTIVE, password: 'old' },
    { password: 'new', mustChangePassword: false },
  );
});
