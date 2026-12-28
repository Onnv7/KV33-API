import { Injectable } from '@nestjs/common';
import type { ProfileStore, ProfileUpdate } from '../application/profile-port';
import { profileContactColumns } from './profile-contact-columns';
import { ProfileRepository } from './profile.repository';

@Injectable()
export class TypeOrmProfileStore implements ProfileStore {
  constructor(private readonly profiles: ProfileRepository) {}

  byAccount(id: string) {
    return this.profiles.findOne({
      where: { account: { id } },
      relations: { account: { role: true } },
    });
  }

  async updateContacts(id: string, changes: ProfileUpdate) {
    const result = await this.profiles.update(
      id,
      profileContactColumns(changes),
    );
    return result.affected !== 0;
  }
}
