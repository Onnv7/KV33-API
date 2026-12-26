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
export type ColumnRules = {
  unique?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
};
export type TableColumn = {
  id: string;
  builtin: boolean;
  role: 'insurance' | 'ownerType' | 'appendix' | 'approval' | null;
  linkedRole: 'ownerType' | 'appendix' | null;
  label: string;
  type: ColumnType | null;
  required: boolean;
  rules: ColumnRules;
  options: ColumnOption[];
  hidden: boolean;
  locked: boolean;
};

export type ColumnUsage = {
  usageCount: number;
  emptyCount: number;
  usedOptionIds: string[];
};
export type ColumnConflicts = { duplicates: string[]; outOfRange: number };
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
  | 'required-value'
  | 'duplicate-value'
  | 'rows-duplicated'
  | 'rows-out-of-range';

export class TableColumnError extends Error {
  constructor(
    readonly reason: TableColumnFailure,
    readonly label?: string,
    readonly conflicts: string[] = [],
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
