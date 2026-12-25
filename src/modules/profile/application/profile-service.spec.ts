import { ProfileService } from './profile-service';
const store = { byId: jest.fn(), byAccount: jest.fn(), save: jest.fn() };
const service = new ProfileService(store, () => ({ id: 'a' }));
it('checks ownership before reading', async () => {
  await expect(service.getProfile('b')).rejects.toMatchObject({
    reason: 'forbidden',
  });
  expect(store.byAccount).not.toHaveBeenCalled();
});
it('distinguishes a missing profile from a missing session', async () => {
  await expect(service.getProfile('a')).rejects.toMatchObject({
    reason: 'missing',
  });
  await expect(
    new ProfileService(store, () => undefined).getProfile('a'),
  ).rejects.toMatchObject({ reason: 'unauthorized' });
});
it('updates only the loaded owner profile', async () => {
  const profile = { account: { id: 'a' } };
  store.byId.mockResolvedValue(profile);
  const changes = {
    firstName: 'A',
    lastName: 'B',
    email: '',
    phoneNumber: '',
    birthDate: '2000-01-01',
  };
  await service.updateProfile('p', changes);
  expect(store.save).toHaveBeenCalledWith(profile, changes);
});
