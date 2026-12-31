import {
  ProfileError,
  type ProfileStore,
  type ProfileUpdate,
} from './profile-port';

export class ProfileService {
  constructor(
    private readonly store: ProfileStore,
    private readonly currentId: () => string | undefined,
  ) {}

  private async ownProfile() {
    const accountId = this.currentId();
    if (!accountId) throw new ProfileError('unauthorized');

    const profile = await this.store.byAccount(accountId);
    if (!profile) throw new ProfileError('missing');
    return profile;
  }

  async getProfile() {
    const {
      firstName,
      lastName,
      account,
      email,
      phoneNumber,
      rank,
      birthDate,
    } = await this.ownProfile();
    return {
      id: account.id,
      username: account.username,
      mustChangePassword: account.mustChangePassword,
      role: account.role?.name ?? null,
      firstName,
      lastName,
      email,
      phoneNumber,
      rank,
      birthDate,
      status: account.status,
    };
  }

  async updateProfile({ email, phoneNumber, rank, birthDate }: ProfileUpdate) {
    const profile = await this.ownProfile();
    if (
      email === undefined &&
      phoneNumber === undefined &&
      rank === undefined &&
      birthDate === undefined
    )
      return;

    if (
      !(await this.store.updateContacts(profile.id, {
        email,
        phoneNumber,
        rank,
        birthDate,
      }))
    ) {
      throw new ProfileError('missing');
    }
  }
}
