import type { TableColumn } from './table-column';

export function facilityStatusColumn(columns: readonly TableColumn[]) {
  return columns.find(
    (column) =>
      !column.builtin &&
      !column.hidden &&
      column.type === 'SELECT' &&
      column.role === 'facilityStatus',
  );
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
