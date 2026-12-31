import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InspectionDocsOfficerValuesEntity } from '../../../database/entities/inspection-docs-officer-values.entity';
import { InspectionDocsSettingsEntity } from '../../../database/entities/inspection-docs-settings.entity';
import type { SettingsStore } from '../application/inspection-docs-ports';
import {
  templateKinds,
  type FieldValues,
  type StoredTemplate,
  type TemplateKind,
} from '../domain/inspection-docs';

const id = 1;

const columns = {
  thong_bao: {
    file: 'thongBao',
    name: 'thongBaoName',
    at: 'thongBaoUploadedAt',
  },
  danh_sach: {
    file: 'danhSach',
    name: 'danhSachName',
    at: 'danhSachUploadedAt',
  },
  quyet_dinh: {
    file: 'quyetDinh',
    name: 'quyetDinhName',
    at: 'quyetDinhUploadedAt',
  },
} as const satisfies Record<
  TemplateKind,
  Record<'file' | 'name' | 'at', keyof InspectionDocsSettingsEntity>
>;

@Injectable()
export class TypeOrmSettingsStore implements SettingsStore {
  constructor(private readonly database: DataSource) {}

  private get repository() {
    return this.database.getRepository(InspectionDocsSettingsEntity);
  }

  private async upsert(change: Partial<InspectionDocsSettingsEntity>) {
    await this.repository.upsert({ id, ...change }, ['id']);
  }

  private get officerValues() {
    return this.database.getRepository(InspectionDocsOfficerValuesEntity);
  }

  async values(officerId: string) {
    const row = await this.officerValues.findOneBy({ accountId: officerId });
    return row?.values ?? {};
  }

  async saveValues(officerId: string, values: Partial<FieldValues>) {
    await this.officerValues.upsert({ accountId: officerId, values }, [
      'accountId',
    ]);
  }

  async templates() {
    const row = await this.repository.findOne({
      where: { id },
      select: {
        id: true,
        thongBaoName: true,
        thongBaoUploadedAt: true,
        danhSachName: true,
        danhSachUploadedAt: true,
        quyetDinhName: true,
        quyetDinhUploadedAt: true,
      },
    });
    return Object.fromEntries(
      templateKinds.map((kind) => {
        const name = row?.[columns[kind].name];
        const at = row?.[columns[kind].at];
        return [kind, name && at ? { fileName: name, uploadedAt: at } : null];
      }),
    ) as Record<TemplateKind, Omit<StoredTemplate, 'file'> | null>;
  }

  async template(kind: TemplateKind) {
    const { file, name, at } = columns[kind];
    const row = await this.repository.findOne({
      where: { id },
      select: { id: true, [file]: true, [name]: true, [at]: true },
    });
    const content = row?.[file];
    const fileName = row?.[name];
    const uploadedAt = row?.[at];
    return content && fileName && uploadedAt
      ? { file: content, fileName, uploadedAt }
      : null;
  }

  saveTemplate(kind: TemplateKind, template: StoredTemplate | null) {
    const { file, name, at } = columns[kind];
    return this.upsert({
      [file]: template?.file ?? null,
      [name]: template?.fileName ?? null,
      [at]: template?.uploadedAt ?? null,
    });
  }
}
