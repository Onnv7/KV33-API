import type { ColumnType } from './table-column';

export type SumColumn = { id: string; label: string; type: ColumnType };

export function emptySums(columns: SumColumn[]): Record<string, number> {
  return Object.fromEntries(columns.map(({ id }) => [id, 0]));
}

export function addSums(
  target: Record<string, number>,
  values: Record<string, number>,
) {
  for (const [id, value] of Object.entries(values)) {
    target[id] = (target[id] ?? 0) + value;
  }
}
