import { AccountStatus, Role } from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AuthService } from './auth-service';

function fakeStore() {
  return {
    active: jest.fn(),
    login: jest.fn(),
    exists: jest.fn(),
    activeWithRoles: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    reset: jest.fn(),
  };
}

describe('AuthService.refreshToken', () => {
  const setup = (account: object | null) => {
    const tokens = {
      verifyRefreshToken: jest.fn((token: string) => ({
        username: token,
        id: 'u1',
        roles: [Role.ADMIN],
      })),
      generateAccessToken: jest.fn(() => 'access'),
      generateRefreshToken: jest.fn(() => 'refresh'),
    };
    const accounts = { activeWithRoles: jest.fn().mockResolvedValue(account) };
    const service = new AuthService(
      { ...fakeStore(), ...accounts },
      { compare: jest.fn(), hash: jest.fn(), hashDefault: jest.fn() },
      tokens,
      () => undefined,
    );
    return { service, tokens };
  };

  it('issues tokens with the current roles, not those in the old token', async () => {
    const { service, tokens } = setup({
      id: 'u1',
      username: 'officer',
      roles: [{ name: Role.INSPECTION_OFFICER }],
    });
    await service.refreshToken('token');
    expect(tokens.generateAccessToken).toHaveBeenCalledWith({
      id: 'u1',
      username: 'officer',
      roles: [Role.INSPECTION_OFFICER],
    });
  });

  it('rejects an account that is no longer active', async () => {
    const { service } = setup(null);
    await expect(service.refreshToken('token')).rejects.toMatchObject({
      errorData: ErrorResponseData.UNAUTHORIZED,
    });
  });

  it('rejects a missing or invalid token', async () => {
    const { service, tokens } = setup(null);
    tokens.verifyRefreshToken.mockImplementation(() => {
      throw new Error('jwt must be provided');
    });
    await expect(service.refreshToken('')).rejects.toMatchObject({
      errorData: ErrorResponseData.UNAUTHORIZED,
    });
  });
});

describe('AuthService passwords', () => {
  const store = fakeStore();
  const passwords = {
    compare: jest.fn(),
    hash: jest.fn(),
    hashDefault: jest.fn(),
  };
  const tokens = {
    generateAccessToken: jest.fn(),
    generateRefreshToken: jest.fn(),
    verifyRefreshToken: jest.fn(),
  };
  const service = new AuthService(store, passwords, tokens, () => 'u1');
  it('does not sign tokens for an incorrect password', async () => {
    store.login.mockResolvedValue({
      status: AccountStatus.ACTIVE,
      password: 'stored',
    });
    passwords.compare.mockResolvedValue(false);
    await expect(
      service.loginAccount({ username: 'u', password: 'bad' }),
    ).rejects.toMatchObject({ reason: 'CREDENTIAL_WRONG' });
    expect(passwords.compare).toHaveBeenCalledWith('bad', 'stored');
    expect(tokens.generateAccessToken).not.toHaveBeenCalled();
    expect(tokens.generateRefreshToken).not.toHaveBeenCalled();
  });
  it('saves a replacement hash after checking the old password', async () => {
    store.active.mockResolvedValue({ id: 'u1', password: 'stored' });
    passwords.compare.mockResolvedValue(true);
    passwords.hash.mockResolvedValue('new hash');
    await service.changePassword(
      { oldPassword: 'old', newPassword: 'new' },
      'u1',
    );
    expect(passwords.compare).toHaveBeenCalledWith('old', 'stored');
    expect(store.save).toHaveBeenCalledWith({ id: 'u1', password: 'new hash' });
  });
});
