import type { TableColumn } from './table-column';

function facilitySelectColumn(
  columns: readonly TableColumn[],
  role: 'facilityStatus' | 'appendix2',
) {
  return columns.find(
    (column) =>
      !column.builtin &&
      !column.hidden &&
      column.type === 'SELECT' &&
      column.role === role,
  );
}

export function facilityStatusColumn(columns: readonly TableColumn[]) {
  return facilitySelectColumn(columns, 'facilityStatus');
}

export function appendix2Column(columns: readonly TableColumn[]) {
  return facilitySelectColumn(columns, 'appendix2');
}

export function reportAppendix2(
  column: TableColumn | undefined,
  submitted: string | null | undefined,
  recorded: string | null,
  current: unknown,
): string | null | undefined {
  if (!column) return recorded;
  const valid = (id: unknown): id is string =>
    typeof id === 'string' &&
    (id === recorded || column.options.some((option) => option.id === id));
  if (submitted === null || submitted === '') return null;
  if (submitted !== undefined) return valid(submitted) ? submitted : undefined;
  if (recorded !== null) return recorded;
  return valid(current) ? current : null;
}

export function recordedFacilityStatus(
  columns: readonly TableColumn[],
  value: string | null | undefined,
): { id: string; label: string } | null {
  const option = facilityStatusColumn(columns)?.options.find(
    ({ id }) => id === value,
  );
  return option ? { id: option.id, label: option.label } : null;
}
