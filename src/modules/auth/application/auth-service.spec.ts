import { AccountStatus, Role } from '../../../shared/domain/enums';
import { PRIMARY_ADMIN_USERNAME } from '../../account/domain/primary-admin';
import type { User } from './auth-port';
import { AuthService } from './auth-service';
import {
  REMEMBER_LOGIN_SECONDS,
  type PayloadToken,
  type RefreshPayload,
} from '../domain/token-payload';

const account: User = {
  id: 'u1',
  username: 'officer',
  role: { name: Role.INSPECTION_OFFICER },
  password: 'stored hash',
  status: AccountStatus.ACTIVE,
  mustChangePassword: false,
};

function setup(currentId: () => string | undefined = () => account.id) {
  const store = {
    byId: jest.fn().mockResolvedValue(account),
    login: jest.fn().mockResolvedValue(account),
    exists: jest.fn().mockResolvedValue(false),
    changePassword: jest.fn().mockResolvedValue(true),
    create: jest.fn(),
    reset: jest.fn().mockResolvedValue(true),
  };
  const passwords = {
    compare: jest.fn().mockResolvedValue(true),
    hash: jest.fn().mockResolvedValue('new hash'),
    hashDefault: jest.fn().mockResolvedValue('default hash'),
    isDefault: jest.fn().mockReturnValue(false),
  };
  const tokens = {
    verifyRefreshToken: jest.fn((): RefreshPayload => ({
      username: 'old',
      id: account.id,
      role: Role.ADMIN,
      exp: Math.floor(Date.now() / 1000) + 60,
    })),
    generateAccessToken: jest.fn(() => 'access'),
    generateRefreshToken: jest.fn<string, [PayloadToken, number | null]>(
      () => 'refresh',
    ),
  };
  const service = new AuthService(store, passwords, tokens, currentId);
  return { service, store, passwords, tokens };
}

describe('AuthService.refreshToken', () => {
  it('issues tokens with the current database identity and role', async () => {
    const { service, tokens } = setup();
    await expect(service.refreshToken('token')).resolves.toEqual({
      accessToken: 'access',
      refreshToken: 'refresh',
      refreshMaxAgeSeconds: null,
    });
    expect(tokens.generateAccessToken).toHaveBeenCalledWith({
      id: account.id,
      username: account.username,
      role: Role.INSPECTION_OFFICER,
    });
  });

  it('keeps a remembered login ending thirty days after sign-in', async () => {
    const { service, tokens } = setup();
    const now = Math.floor(Date.now() / 1000);
    tokens.verifyRefreshToken.mockReturnValue({
      id: account.id,
      username: account.username,
      role: Role.INSPECTION_OFFICER,
      remember: true,
      exp: now + 1000,
    });
    const result = await service.refreshToken('token');
    const [, seconds] = tokens.generateRefreshToken.mock.calls[0];
    expect(seconds).toBeGreaterThan(990);
    expect(seconds).toBeLessThanOrEqual(1000);
    expect(result.refreshMaxAgeSeconds).toBe(seconds);
  });

  it('rejects a locked account and issues no tokens', async () => {
    const { service, store, tokens } = setup();
    store.byId.mockResolvedValue({
      ...account,
      status: AccountStatus.INACTIVE,
    });
    await expect(service.refreshToken('token')).rejects.toMatchObject({
      reason: 'UNAUTHORIZED',
    });
    expect(tokens.generateAccessToken).not.toHaveBeenCalled();
    expect(tokens.generateRefreshToken).not.toHaveBeenCalled();
  });

  it('rejects a missing account', async () => {
    const { service, store } = setup();
    store.byId.mockResolvedValue(null);
    await expect(service.refreshToken('token')).rejects.toMatchObject({
      reason: 'UNAUTHORIZED',
    });
  });

  it('rejects an invalid token before looking up the account', async () => {
    const { service, store, tokens } = setup();
    tokens.verifyRefreshToken.mockImplementation(() => {
      throw new Error('jwt must be provided');
    });
    await expect(service.refreshToken('')).rejects.toMatchObject({
      reason: 'UNAUTHORIZED',
    });
    expect(store.byId).not.toHaveBeenCalled();
  });
});

describe('AuthService.loginAccount', () => {
  const credentials = { username: account.username, password: 'password' };

  it('rejects inactive accounts before checking their passwords', async () => {
    const { service, store, passwords } = setup();
    store.login.mockResolvedValue({
      ...account,
      status: AccountStatus.INACTIVE,
    });
    await expect(service.loginAccount(credentials)).rejects.toMatchObject({
      reason: 'ACCOUNT_INACTIVE',
    });
    expect(passwords.compare).not.toHaveBeenCalled();
  });

  it('issues a thirty-day refresh token when asked to remember the login', async () => {
    const { service, tokens } = setup();
    const result = await service.loginAccount({
      ...credentials,
      rememberMe: true,
    });
    expect(tokens.generateRefreshToken).toHaveBeenCalledWith(
      expect.objectContaining({ id: account.id }),
      REMEMBER_LOGIN_SECONDS,
    );
    expect(result.refreshMaxAgeSeconds).toBe(REMEMBER_LOGIN_SECONDS);
  });

  it('issues a session refresh token without remember', async () => {
    const { service, tokens } = setup();
    const result = await service.loginAccount(credentials);
    expect(tokens.generateRefreshToken).toHaveBeenCalledWith(
      expect.objectContaining({ id: account.id }),
      null,
    );
    expect(result.refreshMaxAgeSeconds).toBeNull();
  });

  it('rejects an incorrect password and issues no tokens', async () => {
    const { service, passwords, tokens } = setup();
    passwords.compare.mockResolvedValue(false);
    await expect(service.loginAccount(credentials)).rejects.toMatchObject({
      reason: 'CREDENTIAL_WRONG',
    });
    expect(tokens.generateAccessToken).not.toHaveBeenCalled();
    expect(tokens.generateRefreshToken).not.toHaveBeenCalled();
  });
});

describe('AuthService.changePassword', () => {
  const change = {
    oldPassword: 'current password',
    newPassword: 'new password',
  };

  it('checks the old password and updates the hash for the signed-in account', async () => {
    const { service, store, passwords } = setup();
    await service.changePassword(change);
    expect(store.byId).toHaveBeenCalledWith(account.id);
    expect(passwords.compare).toHaveBeenCalledWith(
      change.oldPassword,
      account.password,
    );
    expect(passwords.hash).toHaveBeenCalledWith(change.newPassword);
    expect(store.changePassword).toHaveBeenCalledWith(
      account.id,
      account.password,
      'new hash',
    );
  });

  it('rejects a bad old password without an unauthorized error', async () => {
    const { service, store, passwords } = setup();
    passwords.compare.mockResolvedValue(false);
    await expect(service.changePassword(change)).rejects.toMatchObject({
      reason: 'OLD_PASSWORD_WRONG',
    });
    expect(store.changePassword).not.toHaveBeenCalled();
  });

  it('rejects reusing the old password', async () => {
    const { service, store, passwords } = setup();
    await expect(
      service.changePassword({ ...change, newPassword: change.oldPassword }),
    ).rejects.toMatchObject({ reason: 'NEW_PASSWORD_UNCHANGED' });
    expect(passwords.hash).not.toHaveBeenCalled();
    expect(store.changePassword).not.toHaveBeenCalled();
  });

  it('rejects the configured default password', async () => {
    const { service, store, passwords } = setup();
    passwords.isDefault.mockReturnValue(true);
    await expect(service.changePassword(change)).rejects.toMatchObject({
      reason: 'NEW_PASSWORD_UNCHANGED',
    });
    expect(store.changePassword).not.toHaveBeenCalled();
  });

  it('rejects an unauthenticated password change', async () => {
    const { service, store } = setup(() => undefined);
    await expect(service.changePassword(change)).rejects.toMatchObject({
      reason: 'UNAUTHORIZED',
    });
    expect(store.byId).not.toHaveBeenCalled();
  });
});

describe('AuthService.resetPassword', () => {
  const primary = {
    ...account,
    id: 'primary',
    username: PRIMARY_ADMIN_USERNAME,
    role: { name: Role.ADMIN },
  };

  it('prevents another administrator from resetting the primary account password', async () => {
    const { service, store, passwords } = setup();
    store.byId.mockResolvedValue(primary);
    await expect(service.resetPassword(primary.id)).rejects.toMatchObject({
      reason: 'PRIMARY_ADMIN_PROTECTED',
    });
    expect(passwords.hashDefault).not.toHaveBeenCalled();
    expect(store.reset).not.toHaveBeenCalled();
  });

  it('lets the primary administrator reset their own password', async () => {
    const { service, store } = setup(() => primary.id);
    store.byId.mockResolvedValue(primary);
    await service.resetPassword(primary.id);
    expect(store.reset).toHaveBeenCalledWith(primary.id, 'default hash');
  });
});

describe('AuthService.createAccount', () => {
  const newAccount = {
    username: 'new.officer',
    firstName: 'An',
    lastName: 'Nguyễn',
    role: Role.INSPECTION_OFFICER,
    email: null,
  };

  it('uses the configured default password', async () => {
    const { service, store } = setup();
    await service.createAccount(newAccount);
    expect(store.create).toHaveBeenCalledWith({
      username: newAccount.username,
      role: newAccount.role,
      password: 'default hash',
      profile: { firstName: 'An', lastName: 'Nguyễn', email: null },
    });
  });

  it('rejects an existing username', async () => {
    const { service, store } = setup();
    store.exists.mockResolvedValue(true);
    await expect(service.createAccount(newAccount)).rejects.toMatchObject({
      reason: 'USERNAME_EXISTED',
    });
    expect(store.create).not.toHaveBeenCalled();
  });
});
