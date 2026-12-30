export const columnColors = [
  'auto',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
] as const;
export type ColumnColor = (typeof columnColors)[number];

export const columnTables = [
  'facility',
  'report',
  'penalty',
  'outreach',
  'figures',
  'schedule',
] as const;
export type ColumnTable = (typeof columnTables)[number];

export const columnTypes = [
  'TEXT',
  'LONG_TEXT',
  'PHONE',
  'EMAIL',
  'URL',
  'LOCATION',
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
export type FieldConstraint = 'required' | 'maxLength';
export type FieldRules = { required?: boolean; maxLength?: number | null };
export type ColumnField = {
  key: string;
  label: string;
  required: boolean;
  unique: boolean;
  maxLength: number | null;
  editable: FieldConstraint[];
};
export type FieldInput = FieldRules & { key: string };
export type ColumnRules = {
  fields?: Record<string, FieldRules>;
  unique?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
};
export type ColumnGroup = { id: string; name: string; position: number };

export const facilitySourceKeys = [
  'name',
  'pc07Code',
  'commandCenterCode',
  'streetName',
  'neighborhood',
  'ward',
  'field',
  'industry',
  'managementOfficer',
] as const;

export function isLockedSource(table: string, sourceKey: string | null) {
  return table === 'schedule' && sourceKey === 'name';
}

export function isSourceColumn(column: Pick<TableColumn, 'sourceKey'>) {
  return column.sourceKey != null;
}

export type TableColumn = {
  sourceKey: string | null;
  color: ColumnColor | null;
  groupId: string | null;
  id: string;
  builtin: boolean;
  role:
    | 'insurance'
    | 'ownerType'
    | 'appendix'
    | 'appendix2'
    | 'approval'
    | 'facilityStatus'
    | 'outreachAddress'
    | null;
  linkedRole: 'ownerType' | 'appendix' | 'facilityStatus' | null;
  label: string;
  type: ColumnType | null;
  required: boolean;
  rules: ColumnRules;
  options: ColumnOption[];
  hidden: boolean;
  locked: boolean;
  fields: ColumnField[];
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
    readonly detail?: string,
    readonly officerId?: string,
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
