export const columnTables = ['facility', 'report', 'penalty'] as const;
export type ColumnTable = (typeof columnTables)[number];

export const columnTypes = [
  'TEXT',
  'LONG_TEXT',
  'PHONE',
  'EMAIL',
  'URL',
  'INTEGER',
  'NUMBER',
  'MONEY',
  'PERCENT',
  'DATE',
  'TIME',
  'DATETIME',
  'BOOLEAN',
  'ENUM',
  'SELECT',
  'MULTI_DROPLIST',
  'MULTI_SELECT',
] as const;
export type ColumnType = (typeof columnTypes)[number];

export type ColumnOption = { id: string; label: string; hidden: boolean };
export type TableColumn = {
  id: string;
  builtin: boolean;
  label: string;
  type: ColumnType | null;
  required: boolean;
  options: ColumnOption[];
  hidden: boolean;
  locked: boolean;
};

export type ColumnUsage = { usageCount: number; usedOptionIds: string[] };
export type ManagedTableColumn = TableColumn & ColumnUsage;

export type CustomValue = string | number | boolean | string[];
export type CustomValues = Record<string, CustomValue>;
export type CustomValueChanges = Record<string, CustomValue | null>;

export type TableColumnFailure =
  | 'not-found'
  | 'invalid'
  | 'duplicate'
  | 'in-use'
  | 'builtin'
  | 'invalid-value'
  | 'required-value';

export class TableColumnError extends Error {
  constructor(
    readonly reason: TableColumnFailure,
    readonly label?: string,
  ) {
    super(reason);
  }
}

export function normalizeLabel(label: string) {
  const normalized = label.trim().replace(/\s+/g, ' ');
  if (!normalized || Array.from(normalized).length > 100) {
    throw new TableColumnError('invalid');
  }
  return normalized;
}

export function hasOptions(type: ColumnType) {
  return ['ENUM', 'SELECT', 'MULTI_DROPLIST', 'MULTI_SELECT'].includes(type);
}
