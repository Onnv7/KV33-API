import {
  archiveEntryNames,
  archiveName,
  bundledFileNames,
  documentValues,
  emptyValues,
  fieldKeys,
  InspectionDocsError,
  maxTemplateSize,
  rememberedValues,
  templateKinds,
  type GenerateCommand,
  type StoredTemplate,
  type TemplateKind,
  type TemplateOutline,
  type TemplateSummary,
} from '../domain/inspection-docs';
import type { TextEdit } from '../../daily-word/domain/daily-word';
import { Role } from '../../../shared/domain/enums';
import type {
  Actor,
  OfficerDirectory,
  RegistrationDocuments,
  ScheduleScope,
  SettingsStore,
} from './inspection-docs-ports';

export class InspectionDocsService {
  constructor(
    private readonly settings: SettingsStore,
    private readonly scope: ScheduleScope,
    private readonly officers: OfficerDirectory,
    private readonly documents: RegistrationDocuments,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async officerOf(actor: Actor, officerId?: string) {
    const id = actor.role === Role.ADMIN ? officerId?.trim() : actor.id;
    if (!id) throw new InspectionDocsError('Hãy chọn cán bộ để tạo hồ sơ.');
    const officer = await this.officers.officer(id);
    if (!officer) throw new InspectionDocsError('Không tìm thấy cán bộ.');
    return officer;
  }

  async defaults(actor: Actor, officerId?: string) {
    const officer = await this.officerOf(actor, officerId);
    const stored = await this.settings.values(officer.id);
    const values = emptyValues();
    for (const key of fieldKeys)
      if (typeof stored[key] === 'string') values[key] = stored[key];
    return { values, officer };
  }

  async generate(
    actor: Actor,
    { officerId, inspectionIds, values, rows, red }: GenerateCommand,
  ) {
    const officer = await this.officerOf(actor, officerId);
    const ids = [...new Set(inspectionIds)];
    if ((await this.scope.ownedCount(actor, officer.id, ids)) !== ids.length)
      throw new InspectionDocsError('Chỉ tạo hồ sơ cho lịch của một cán bộ.');
    const filled = documentValues(values, rows);
    const files = await Promise.all(
      templateKinds.map(async (kind) => ({
        name: archiveEntryNames[kind],
        file: await this.documents.fill(
          (await this.templateFile(kind)).file,
          filled,
          kind === 'danh_sach' ? rows : undefined,
          red,
        ),
      })),
    );
    const file = await this.documents.archive(files);
    await this.settings.saveValues(officer.id, rememberedValues(values));
    return { file, fileName: archiveName(values.thang_kiem_tra) };
  }

  async templates(): Promise<TemplateSummary[]> {
    const stored = await this.settings.templates();
    return templateKinds.map((kind) => {
      const template = stored[kind];
      return {
        kind,
        fileName: template?.fileName ?? bundledFileNames[kind],
        uploadedAt: template?.uploadedAt ?? null,
        isDefault: !template,
      };
    });
  }

  async upload(
    kind: TemplateKind,
    file: Buffer | undefined,
    fileName: string | undefined,
  ) {
    if (
      !file ||
      !fileName ||
      !/\.docx$/i.test(fileName) ||
      file.length > maxTemplateSize
    )
      throw new InspectionDocsError(
        'Vui lòng tải tệp .docx có dung lượng tối đa 5 MB.',
      );
    if (!fileName.trim() || fileName.length > 255)
      throw new InspectionDocsError('Tên tệp mẫu không hợp lệ.');
    await this.documents.check(file);
    await this.replaceTemplate(kind, {
      file,
      fileName,
      uploadedAt: this.now(),
    });
    return this.templates();
  }

  async reset(kind: TemplateKind) {
    await this.replaceTemplate(kind, null);
    return this.templates();
  }

  private async replaceTemplate(
    kind: TemplateKind,
    next: StoredTemplate | null,
  ) {
    const current = await this.settings.template(kind);
    if (!current && !next) return;
    await this.settings.saveTemplate(kind, next, current);
  }

  async outline(kind: TemplateKind): Promise<TemplateOutline> {
    const [stored, previous] = await Promise.all([
      this.settings.template(kind),
      this.settings.previousInfo(kind),
    ]);
    const file = stored?.file ?? (await this.documents.bundled(kind));
    return {
      kind,
      fileName: stored?.fileName ?? bundledFileNames[kind],
      uploadedAt: stored?.uploadedAt ?? null,
      isDefault: !stored,
      hasPrevious: !!previous,
      previousUploadedAt: previous?.uploadedAt ?? null,
      blocks: await this.documents.outline(file),
    };
  }

  async editText(kind: TemplateKind, edits: readonly TextEdit[]) {
    const { file, fileName } = await this.templateFile(kind);
    const edited = await this.documents.editText(file, edits);
    if (edits.some(({ text, expected }) => text !== expected))
      await this.replaceTemplate(kind, {
        file: edited,
        fileName,
        uploadedAt: this.now(),
      });
    return this.outline(kind);
  }

  async restore(kind: TemplateKind) {
    const previous = await this.settings.previous(kind);
    if (!previous)
      throw new InspectionDocsError('Chưa có bản trước để khôi phục.');
    const current = await this.settings.template(kind);
    await this.settings.saveTemplate(kind, previous.template, current);
    return this.outline(kind);
  }

  async templateFile(kind: TemplateKind) {
    const stored = await this.settings.template(kind);
    if (stored) return { file: stored.file, fileName: stored.fileName };
    return {
      file: await this.documents.bundled(kind),
      fileName: bundledFileNames[kind],
    };
  }
}
