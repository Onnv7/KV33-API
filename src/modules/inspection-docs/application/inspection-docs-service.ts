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
  type TemplateKind,
  type TemplateSummary,
} from '../domain/inspection-docs';
import type {
  Actor,
  RegistrationDocuments,
  ScheduleScope,
  SettingsStore,
} from './inspection-docs-ports';

export class InspectionDocsService {
  constructor(
    private readonly settings: SettingsStore,
    private readonly scope: ScheduleScope,
    private readonly documents: RegistrationDocuments,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async defaults() {
    const stored = await this.settings.values();
    const values = emptyValues();
    for (const key of fieldKeys)
      if (typeof stored[key] === 'string') values[key] = stored[key];
    return { values };
  }

  async generate(
    actor: Actor,
    { inspectionIds, values, rows }: GenerateCommand,
  ) {
    const ids = [...new Set(inspectionIds)];
    if ((await this.scope.visibleCount(actor, ids)) !== ids.length)
      throw new InspectionDocsError(
        'Có lịch kiểm tra không tồn tại hoặc bạn không có quyền tạo hồ sơ.',
        'forbidden',
      );
    const filled = documentValues(values, rows);
    const files = await Promise.all(
      templateKinds.map(async (kind) => ({
        name: archiveEntryNames[kind],
        file: await this.documents.fill(
          (await this.templateFile(kind)).file,
          filled,
          kind === 'danh_sach' ? rows : undefined,
        ),
      })),
    );
    const file = await this.documents.archive(files);
    await this.settings.saveValues(rememberedValues(values));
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
    await this.settings.saveTemplate(kind, {
      file,
      fileName,
      uploadedAt: this.now(),
    });
    return this.templates();
  }

  async reset(kind: TemplateKind) {
    await this.settings.saveTemplate(kind, null);
    return this.templates();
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
