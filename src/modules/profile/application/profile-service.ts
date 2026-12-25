import {
  ProfileError,
  type ProfileStore,
  type ProfileUpdate,
} from './profile-port';

export class ProfileService {
  constructor(
    private readonly store: ProfileStore,
    private readonly currentUser: () => { id: string } | undefined,
  ) {}
  private checkOwner(id: string) {
    const user = this.currentUser();
    if (!user) throw new ProfileError('unauthorized');
    if (user.id !== id) throw new ProfileError('forbidden');
  }

  async getProfile(accountId: string) {
    this.checkOwner(accountId);
    const profile = await this.store.byAccount(accountId);
    if (!profile) throw new ProfileError('missing');
    const { id, firstName, lastName, account, email, phoneNumber, birthDate } =
      profile;
    return {
      id,
      firstName,
      lastName,
      roles: account.roles.map((role) => role.name),
      email,
      phoneNumber,
      birthDate,
    };
  }

  async updateProfile(profileId: string, body: ProfileUpdate) {
    const profile = await this.store.byId(profileId);
    this.checkOwner(profile.account.id);
    await this.store.save(profile, body);
  }
}
