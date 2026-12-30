import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateAccountDto } from '../../auth/presentation/auth.request';
import { AccountStatus } from '../../../shared/domain/enums';
import type { ImportAccountRow } from '../application/account-import';

export function validateImportRow(
  row: ImportAccountRow,
  create: boolean,
): string | undefined {
  const dto = plainToInstance(CreateAccountDto, row);
  const errors = validateSync(dto, { skipMissingProperties: !create });
  if (typeof row.username !== 'string' || !row.username)
    return 'Invalid username';
  if (errors.length)
    return errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .join(', ');
  if (
    row.status !== undefined &&
    !Object.values(AccountStatus).includes(row.status)
  )
    return 'Invalid status';
  return undefined;
}
