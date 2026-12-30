import type {
  DailyData,
  Outline,
  ReportFile,
  Source,
  TemplateMarkers,
  TemplateSettings,
  TextEdit,
} from '../domain/daily-word';
import type { EvaluatedReport } from '../domain/evaluation';

export type WordFile = { file: Buffer; fileName: string };
export type TemplateFile = WordFile & { uploadedAt: Date };
export type StoredTemplate = TemplateSettings &
  TemplateFile & { previous: TemplateFile | null };
export type RenderedFile = { file: Buffer; warnings: string[] };

export interface DailyWordData {
  sources(): Promise<Source[]>;
  load(range: { from: string; to: string }): Promise<{
    sources: Source[];
    rows: DailyData;
    generatedCells?: number;
  }>;
}

export interface TemplateStore {
  find(): Promise<StoredTemplate | null>;
  seed(template: StoredTemplate): Promise<StoredTemplate>;
  change(
    update: (current: StoredTemplate) => Partial<StoredTemplate>,
  ): Promise<StoredTemplate>;
}

export interface WordDocument {
  bundledTemplate(): Promise<WordFile>;
  markers(file: Buffer): Promise<TemplateMarkers>;
  editText(file: Buffer, edits: readonly TextEdit[]): Promise<Buffer>;
  outline(
    file: Buffer,
    report: EvaluatedReport,
    settings: Pick<TemplateSettings, 'config' | 'dropZeroLines'>,
  ): Promise<Pick<Outline, 'blocks' | 'warnings'>>;
  render(
    file: Buffer,
    report: EvaluatedReport,
    settings: Pick<TemplateSettings, 'red' | 'dropZeroLines'>,
    note?: string | null,
  ): Promise<RenderedFile>;
}

export interface ReportStorage {
  save(
    date: string,
    outputName: string,
    file: Buffer,
    automatic: boolean,
  ): Promise<ReportFile>;
  list(today: string): Promise<ReportFile[]>;
  latestAutomatic(
    day: string,
  ): Promise<{ id: string; reportDate: string } | null>;
  read(id: string): Promise<WordFile>;
  remove(id: string): Promise<void>;
  cleanup(today: string): Promise<void>;
}
