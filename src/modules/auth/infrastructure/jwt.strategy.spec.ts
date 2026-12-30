import { ConfigService } from '@nestjs/config';
import { AuthContextProvider } from '../../../shared/auth-context/auth-context.provider';
import { AccountStatus, Role } from '../../../shared/domain/enums';
import { JwtStrategy } from './jwt.strategy';

const token = { id: 'account-id', username: 'old', role: Role.ADMIN };
const account = {
  id: token.id,
  username: 'current',
  role: { name: Role.DEPUTY },
  status: AccountStatus.ACTIVE,
  mustChangePassword: true,
};

function setup() {
  const context = new AuthContextProvider();
  const accounts = { findOne: jest.fn().mockResolvedValue(account) };
  const config = new ConfigService({ JWT_ACCESS_TOKEN_SECRET: 'test-secret' });
  return {
    strategy: new JwtStrategy(context, accounts, config),
    accounts,
    context,
  };
}

it('looks up the token id and uses the current database identity and role', async () => {
  const { strategy, accounts, context } = setup();
  const expectedUser = {
    id: token.id,
    username: account.username,
    role: Role.DEPUTY,
    mustChangePassword: true,
  };
  await expect(strategy.validate(token)).resolves.toEqual(expectedUser);
  expect(accounts.findOne).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: token.id } }),
  );
  expect(context.getAuthContext().user).toEqual(expectedUser);
});

it('rejects a locked account without establishing an identity', async () => {
  const { strategy, accounts, context } = setup();
  accounts.findOne.mockResolvedValue({
    ...account,
    status: AccountStatus.INACTIVE,
  });
  await expect(strategy.validate(token)).resolves.toBeNull();
  expect(context.getAuthContext().user).toBeUndefined();
});

it('rejects a deleted account', async () => {
  const { strategy, accounts } = setup();
  accounts.findOne.mockResolvedValue(null);
  await expect(strategy.validate(token)).resolves.toBeNull();
});

it('rejects an empty token id before querying the database', async () => {
  const { strategy, accounts } = setup();
  await expect(strategy.validate({ ...token, id: '' })).resolves.toBeNull();
  expect(accounts.findOne).not.toHaveBeenCalled();
});

it('preserves a null database role for legacy accounts', async () => {
  const { strategy, accounts } = setup();
  accounts.findOne.mockResolvedValue({ ...account, role: null });
  await expect(strategy.validate(token)).resolves.toMatchObject({ role: null });
});
