import type { TableColumn } from '../../table-column/domain/table-column';

export function reportFacilityStatus(
  column: TableColumn | undefined,
  submitted: string | undefined,
  recorded: string | null,
  reported: boolean,
): string | null | undefined {
  if (!column) return reported ? recorded : null;
  if (submitted === undefined || submitted === '') {
    return column.required ? undefined : null;
  }
  return typeof submitted === 'string' &&
    (submitted === recorded ||
      column.options.some(({ id, hidden }) => id === submitted && !hidden))
    ? submitted
    : undefined;
}
