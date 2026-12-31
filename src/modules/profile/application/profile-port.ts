import type { AccountStatus, Role } from '../../../shared/domain/enums';

export type ProfileFailure = 'missing' | 'unauthorized';

export class ProfileError extends Error {
  constructor(readonly reason: ProfileFailure) {
    super(reason);
  }
}

export interface ProfileUpdate {
  email?: string | null;
  phoneNumber?: string | null;
  rank?: string | null;
  birthDate?: string | null;
}

export interface ProfileRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phoneNumber: string | null;
  rank: string | null;
  birthDate: Date | string | null;
  account: {
    id: string;
    username: string;
    mustChangePassword: boolean;
    role: { name: Role } | null;
    status: AccountStatus;
  };
}

export interface ProfileStore {
  byAccount(id: string): Promise<ProfileRecord | null>;
  updateContacts(id: string, changes: ProfileUpdate): Promise<boolean>;
}
