import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { DailyWordTemplateEntity } from '../../../database/entities/daily-word-template.entity';
import type {
  StoredTemplate,
  TemplateStore,
} from '../application/daily-word-ports';

const id = 1;

function templateOf({
  file,
  fileName,
  uploadedAt,
  config,
  red,
  dropZeroLines,
  outputName,
  previousFile,
  previousFileName,
  previousUploadedAt,
}: DailyWordTemplateEntity): StoredTemplate {
  return {
    file,
    fileName,
    uploadedAt,
    config,
    red,
    dropZeroLines,
    outputName,
    previous:
      previousFile && previousFileName && previousUploadedAt
        ? {
            file: previousFile,
            fileName: previousFileName,
            uploadedAt: previousUploadedAt,
          }
        : null,
  };
}

function rowOf({
  previous,
  ...template
}: Partial<StoredTemplate>): Partial<DailyWordTemplateEntity> {
  if (previous === undefined) return template;
  return {
    ...template,
    previousFile: previous?.file ?? null,
    previousFileName: previous?.fileName ?? null,
    previousUploadedAt: previous?.uploadedAt ?? null,
  };
}

function lockTemplate(manager: EntityManager) {
  return manager.findOne(DailyWordTemplateEntity, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
}

@Injectable()
export class TypeOrmTemplateStore implements TemplateStore {
  constructor(private readonly database: DataSource) {}

  async find() {
    const row = await this.database.manager.findOneBy(DailyWordTemplateEntity, {
      id,
    });
    return row ? templateOf(row) : null;
  }

  async seed(template: StoredTemplate) {
    await this.database
      .createQueryBuilder()
      .insert()
      .into(DailyWordTemplateEntity)
      .values({ id, ...rowOf(template) })
      .orIgnore()
      .execute();
    return templateOf(
      await this.database.manager.findOneByOrFail(DailyWordTemplateEntity, {
        id,
      }),
    );
  }

  change(update: (current: StoredTemplate) => Partial<StoredTemplate>) {
    return this.database.transaction(async (manager) => {
      const row = await lockTemplate(manager);
      if (!row) throw new Error('Daily Word template row is missing');
      return templateOf(
        await manager.save(Object.assign(row, rowOf(update(templateOf(row))))),
      );
    });
  }
}
