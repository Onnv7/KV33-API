import { Role } from '../../../shared/domain/enums';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AuthService } from './auth-service';

describe('AuthService.refreshToken', () => {
  const setup = (account: object | null) => {
    const tokens = {
      verifyRefreshToken: jest.fn(() => ({ id: 'u1', roles: [Role.ADMIN] })),
      generateAccessToken: jest.fn(() => 'access'),
      generateRefreshToken: jest.fn(() => 'refresh'),
    };
    const accounts = { findOne: jest.fn().mockResolvedValue(account) };
    const service = new AuthService(
      {} as never,
      accounts as never,
      tokens as never,
      {} as never,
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
