import type { Role } from '../../../shared/domain/enums';
import type {
  FacilityRow,
  FieldValues,
  Officer,
  PreviousTemplate,
  PreviousTemplateInfo,
  StoredTemplate,
  TemplateBlock,
  TemplateKind,
} from '../domain/inspection-docs';
import type { TextEdit } from '../../daily-word/domain/daily-word';

export type Actor = { id: string; role: Role | null };

export interface SettingsStore {
  values(officerId: string): Promise<Partial<FieldValues>>;
  saveValues(officerId: string, values: Partial<FieldValues>): Promise<void>;
  templates(): Promise<
    Record<TemplateKind, Omit<StoredTemplate, 'file'> | null>
  >;
  template(kind: TemplateKind): Promise<StoredTemplate | null>;
  previous(kind: TemplateKind): Promise<PreviousTemplate | null>;
  previousInfo(kind: TemplateKind): Promise<PreviousTemplateInfo | null>;
  saveTemplate(
    kind: TemplateKind,
    template: StoredTemplate | null,
    previous: StoredTemplate | null,
  ): Promise<void>;
}

export interface ScheduleScope {
  ownedCount(actor: Actor, officerId: string, ids: string[]): Promise<number>;
}

export interface OfficerDirectory {
  officer(id: string): Promise<Officer | null>;
}

export interface RegistrationDocuments {
  bundled(kind: TemplateKind): Promise<Buffer>;
  check(file: Buffer): Promise<void>;
  fill(
    template: Buffer,
    values: Record<string, string>,
    rows?: FacilityRow[],
    red?: boolean,
  ): Promise<Buffer>;
  archive(files: { name: string; file: Buffer }[]): Promise<Buffer>;
  outline(file: Buffer): Promise<TemplateBlock[]>;
  editText(file: Buffer, edits: readonly TextEdit[]): Promise<Buffer>;
}
