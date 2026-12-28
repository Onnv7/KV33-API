import { Injectable } from '@nestjs/common';
import { DataSource, IsNull, Not, type EntityManager } from 'typeorm';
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
  autoTime,
  red,
  dropZeroLines,
  outputName,
  lastAutoRun,
}: DailyWordTemplateEntity): StoredTemplate {
  return {
    file,
    fileName,
    uploadedAt,
    config,
    autoTime,
    red,
    dropZeroLines,
    outputName,
    lastAutoRun,
  };
}

function lockTemplate(manager: EntityManager, scheduled = false) {
  return manager.findOne(DailyWordTemplateEntity, {
    where: scheduled ? { id, autoTime: Not(IsNull()) } : { id },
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
      .values({ id, ...template })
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
        await manager.save(Object.assign(row, update(templateOf(row)))),
      );
    });
  }

  async autoRun(
    operation: (current: StoredTemplate) => Promise<string | null>,
  ) {
    await this.database.transaction(async (manager) => {
      const row = await lockTemplate(manager, true);
      if (!row) return;
      const day = await operation(templateOf(row));
      if (day)
        await manager.update(
          DailyWordTemplateEntity,
          { id },
          { lastAutoRun: day },
        );
    });
  }
}
