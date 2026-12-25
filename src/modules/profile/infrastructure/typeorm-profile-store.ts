import { Injectable } from '@nestjs/common';
import { ProfileRepository } from './profile.repository';
import type {
  ProfileStore,
  ProfileRecord,
  ProfileUpdate,
} from '../application/profile-port';

@Injectable()
export class TypeOrmProfileStore implements ProfileStore {
  constructor(private readonly profiles: ProfileRepository) {}
  byAccount(id: string) {
    return this.profiles.findOne({
      where: { account: { id } },
      relations: { account: { roles: true } },
    });
  }
  byId(id: string) {
    return this.profiles.findOne({
      where: { id },
      relations: { account: true },
    });
  }

  async save(profile: ProfileRecord, changes: ProfileUpdate) {
    await this.profiles.save({ ...profile, ...changes });
  }
}
