import { AccountStatus, Role } from '../../../shared/domain/enums';
import type { ProfileRecord } from './profile-port';
import { ProfileService } from './profile-service';

const profile: ProfileRecord = {
  id: 'profile-id',
  firstName: 'An',
  lastName: 'Nguyễn',
  email: 'person@example.com',
  phoneNumber: null,
  rank: 'Đại úy',
  birthDate: '1990-05-02',
  account: {
    id: 'account-id',
    username: 'person',
    mustChangePassword: false,
    role: { name: Role.DEPUTY },
    status: AccountStatus.ACTIVE,
  },
};

function setup(currentId: () => string | undefined = () => profile.account.id) {
  const store = {
    byAccount: jest.fn().mockResolvedValue(profile),
    updateContacts: jest.fn().mockResolvedValue(true),
  };
  return { store, service: new ProfileService(store, currentId) };
}

it('returns the signed-in account profile with the account id', async () => {
  const { service, store } = setup();
  await expect(service.getProfile()).resolves.toEqual({
    id: 'account-id',
    username: 'person',
    mustChangePassword: false,
    role: Role.DEPUTY,
    firstName: 'An',
    lastName: 'Nguyễn',
    email: 'person@example.com',
    phoneNumber: null,
    rank: 'Đại úy',
    birthDate: '1990-05-02',
    status: AccountStatus.ACTIVE,
  });
  expect(store.byAccount).toHaveBeenCalledWith('account-id');
});

it('writes only the supplied contact fields to the signed-in account profile', async () => {
  const { service, store } = setup();
  const changes = {
    email: null,
    phoneNumber: '+84123456789',
    firstName: 'Changed',
  };
  await service.updateProfile(changes);
  expect(store.byAccount).toHaveBeenCalledWith('account-id');
  expect(store.updateContacts).toHaveBeenCalledWith('profile-id', {
    email: null,
    phoneNumber: '+84123456789',
    rank: undefined,
    birthDate: undefined,
  });
});

it('writes the rank when only the rank is supplied', async () => {
  const { service, store } = setup();
  await service.updateProfile({ rank: 'Thiếu tá' });
  expect(store.updateContacts).toHaveBeenCalledWith('profile-id', {
    email: undefined,
    phoneNumber: undefined,
    rank: 'Thiếu tá',
    birthDate: undefined,
  });
});

it('skips writing when no contact fields are supplied', async () => {
  const { service, store } = setup();
  await service.updateProfile({});
  expect(store.updateContacts).not.toHaveBeenCalled();
});

it('requires a signed-in account', async () => {
  const { service, store } = setup(() => undefined);
  await expect(service.getProfile()).rejects.toMatchObject({
    reason: 'unauthorized',
  });
  await expect(service.updateProfile({ email: null })).rejects.toMatchObject({
    reason: 'unauthorized',
  });
  expect(store.byAccount).not.toHaveBeenCalled();
});

it('reports a missing profile before attempting an update', async () => {
  const { service, store } = setup();
  store.byAccount.mockResolvedValue(null);
  await expect(service.getProfile()).rejects.toMatchObject({
    reason: 'missing',
  });
  await expect(service.updateProfile({ email: null })).rejects.toMatchObject({
    reason: 'missing',
  });
  expect(store.updateContacts).not.toHaveBeenCalled();
});
