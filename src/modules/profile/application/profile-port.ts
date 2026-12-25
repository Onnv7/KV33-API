import type { Role } from '../../../shared/domain/enums';

export type ProfileFailure = 'missing' | 'forbidden' | 'unauthorized';

export class ProfileError extends Error {
  constructor(readonly reason: ProfileFailure) {
    super(reason);
  }
}

export interface ProfileUpdate {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  birthDate: string;
}

export interface ProfileRecord extends Omit<ProfileUpdate, 'birthDate'> {
  id: string;
  birthDate: Date;
  account: { id: string; role: { name: Role } | null };
}

export interface ProfileStore {
  byAccount(id: string): Promise<ProfileRecord | null>;
  byId(id: string): Promise<ProfileRecord | null>;
  save(profile: ProfileRecord, changes: ProfileUpdate): Promise<void>;
}
