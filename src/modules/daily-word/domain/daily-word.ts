export const sourceIds = [
  'inspection',
  'penalty',
  'outreach',
  'figures',
] as const;
export type SourceId = (typeof sourceIds)[number];
export type FieldType =
  'number' | 'money' | 'text' | 'boolean' | 'date' | 'select' | 'multi';
export type Option = { id: string; label: string };
export type Field = {
  id: string;
  label: string;
  type: FieldType;
  options?: Option[];
};
export type Source = { id: SourceId; label: string; fields: Field[] };
export type Value = string | number | boolean | string[] | null | undefined;
export type Row = Record<string, Value>;
export type DailyData = Record<SourceId, Row[]>;

export type Filter =
  | { fieldId: string; op: 'includes'; optionIds: string[] }
  | { fieldId: string; op: 'isTrue' | 'isFalse' | 'nonEmpty' }
  | { fieldId: string; op: 'contains'; text: string };

export const numberFormats = ['plain', 'pad2', 'thousands', 'money'] as const;
export type NumberFormat = (typeof numberFormats)[number];
export const dateFormats = ['report', 'previous', 'long'] as const;
export type DateFormat = (typeof dateFormats)[number];

export type PlaceholderSource =
  | { kind: 'date'; format: DateFormat }
  | { kind: 'text'; text: string }
  | { kind: 'count'; source: SourceId; filters: Filter[]; format: NumberFormat }
  | {
      kind: 'sum';
      source: SourceId;
      fieldId: string;
      filters: Filter[];
      format: NumberFormat;
    }
  | {
      kind: 'list';
      source: SourceId;
      filters: Filter[];
      item: string;
      fallbackItem: { whenZero: string; item: string } | null;
      separator: string;
      lastSeparator: string;
      empty: string;
    };

export type TableCell =
  | { kind: 'template'; text: string }
  | { kind: 'mark'; filters: Filter[]; mark: string };

export type TableSource = {
  source: SourceId;
  filters: Filter[];
  sortBy: string[];
  cells: TableCell[];
  whenEmpty: 'remove' | 'keep';
};

export type DailyWordConfig = {
  placeholders: Record<string, PlaceholderSource>;
  tables: Record<string, TableSource>;
};

export type TemplateSettings = {
  config: DailyWordConfig;
  red: boolean;
  dropZeroLines: boolean;
  outputName: string;
};

export const defaultOutputName = '{dd}.{MM}.PCCC.KV33';

export type TemplateMarkers = { keys: string[]; tables: string[] };
export type TemplateView = TemplateSettings &
  TemplateMarkers & {
    fileName: string;
    uploadedAt: string;
    hasPrevious: boolean;
    previousUploadedAt: string | null;
  };

export type TextPath =
  | { kind: 'paragraph'; body: number }
  | { kind: 'cell'; body: number; row: number; cell: number };

export type TextEdit = { path: TextPath; expected: string; text: string };

export const maxTextEdits = 200;

export type OutlineSegment =
  | { text: string }
  | { key: string; value: string; zero: boolean; configured: boolean };

export type OutlineParagraph = {
  kind: 'paragraph';
  path: TextPath;
  text: string;
  locked: string | null;
  segments: OutlineSegment[];
  dropped: boolean;
};

export type OutlineCell = OutlineSegment[];

export type OutlineRow = {
  cells: OutlineCell[];
  generated: boolean;
  row: number | null;
  texts: string[] | null;
  locked: (string | null)[] | null;
};

export type OutlineTable = {
  kind: 'table';
  body: number;
  key: string | null;
  removed: boolean;
  rows: OutlineRow[];
};

export type OutlineBlock = OutlineParagraph | OutlineTable;

export type Outline = {
  date: string;
  blocks: OutlineBlock[];
  warnings: string[];
  error: string | null;
};

export type ReportFile = {
  id: string;
  reportDate: string;
  fileName: string;
  createdAt: string;
  size: number;
  automatic: boolean;
};

export class DailyWordError extends Error {
  constructor(
    message: string,
    readonly reason: 'invalid' | 'not-found' = 'invalid',
  ) {
    super(message);
  }
}

export const normalizeLabel = (label: string) =>
  label.normalize('NFC').replace(/\s+/g, '').toLocaleLowerCase('vi');

export function generatedNote(cells = 0) {
  return cells > 0 ? `Ghi chú: Số liệu ngày có ${cells} ô tự sinh.` : null;
}
