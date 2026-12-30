import type { Role } from '../../../shared/domain/enums';
import type {
  FacilityRow,
  FieldValues,
  StoredTemplate,
  TemplateKind,
} from '../domain/inspection-docs';

export type Actor = { id: string; role: Role | null };

export interface SettingsStore {
  values(): Promise<Partial<FieldValues>>;
  saveValues(values: Partial<FieldValues>): Promise<void>;
  templates(): Promise<
    Record<TemplateKind, Omit<StoredTemplate, 'file'> | null>
  >;
  template(kind: TemplateKind): Promise<StoredTemplate | null>;
  saveTemplate(
    kind: TemplateKind,
    template: StoredTemplate | null,
  ): Promise<void>;
}

export interface ScheduleScope {
  visibleCount(actor: Actor, ids: string[]): Promise<number>;
}

export interface RegistrationDocuments {
  bundled(kind: TemplateKind): Promise<Buffer>;
  check(file: Buffer): Promise<void>;
  fill(
    template: Buffer,
    values: Record<string, string>,
    rows?: FacilityRow[],
  ): Promise<Buffer>;
  archive(files: { name: string; file: Buffer }[]): Promise<Buffer>;
}
