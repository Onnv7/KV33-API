import type { AccountStatus, Role } from '../../../shared/domain/enums';

export interface ImportAccountRow {
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  birthDate?: string;
  role?: Role;
  status?: AccountStatus;
}

export interface ImportCheckRow {
  row: number;
  action: 'create' | 'update';
  error?: string;
}

export function normalizeImportRow(value: unknown): ImportAccountRow {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return {} as ImportAccountRow;
  const input = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, val]) =>
        [
          'username',
          'firstName',
          'lastName',
          'email',
          'phoneNumber',
          'birthDate',
          'role',
          'status',
        ].includes(key) &&
        val !== '' &&
        val !== null &&
        val !== undefined,
    ),
  ) as unknown as ImportAccountRow;
}

export function assertImportRows(rows: unknown): asserts rows is unknown[] {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500)
    throw new AccountImportError([]);
}

export class AccountImportError extends Error {
  constructor(readonly errors: { row: number; message?: string }[]) {
    super('Invalid account import');
  }
}
