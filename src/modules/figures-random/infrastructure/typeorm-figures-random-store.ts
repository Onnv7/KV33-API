import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ColumnGroupEntity } from '../../../database/entities/column-group.entity';
import { FiguresRandomColumnEntity } from '../../../database/entities/figures-random-column.entity';
import { FiguresRandomSettingsEntity } from '../../../database/entities/figures-random-settings.entity';
import { queryOutreachOfficers } from '../../outreach/infrastructure/outreach-queries';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import type { FiguresRandomStore } from '../application/figures-random-port';
import type {
  RandomColumn,
  RandomSettingsInput,
} from '../domain/figures-random';

const settingsId = 1;

async function queryRandomColumns(
  manager: EntityManager,
): Promise<RandomColumn[]> {
  const [columns, groups, configs] = await Promise.all([
    visibleColumns(manager, 'figures'),
    manager.find(ColumnGroupEntity, { where: { tableName: 'figures' } }),
    manager.find(FiguresRandomColumnEntity),
  ]);
  const groupNames = new Map(groups.map(({ id, name }) => [id, name]));
  const byColumn = new Map(configs.map((config) => [config.columnId, config]));
  return columns.flatMap(({ id, label, type, rules, groupId }) => {
    if ((type !== 'INTEGER' && type !== 'NUMBER') || rules.unique) return [];
    const config = byColumn.get(id);
    return [
      {
        columnId: id,
        label,
        group: (groupId && groupNames.get(groupId)) || null,
        type,
        ruleMin: rules.min ?? null,
        ruleMax: rules.max ?? null,
        enabled: config?.enabled ?? false,
        min: config?.min ?? null,
        max: config?.max ?? null,
      },
    ];
  });
}

@Injectable()
export class TypeOrmFiguresRandomStore implements FiguresRandomStore {
  constructor(private readonly dataSource: DataSource) {}

  async settings() {
    const settings = await this.dataSource.manager.findOneBy(
      FiguresRandomSettingsEntity,
      { id: settingsId },
    );
    return (
      settings && {
        autoTime: settings.autoTime,
        weekdays: settings.weekdays,
        lastRun: settings.lastRun,
        updatedBy: settings.updatedById,
      }
    );
  }

  columns() {
    return queryRandomColumns(this.dataSource.manager);
  }

  async officerIds() {
    const officers = await queryOutreachOfficers(this.dataSource.manager);
    return officers.map(({ id }) => id);
  }

  async save(
    { autoTime, weekdays, columns }: RandomSettingsInput,
    actorId: string,
  ) {
    await this.dataSource.transaction(async (manager) => {
      await manager.save(FiguresRandomSettingsEntity, {
        id: settingsId,
        autoTime,
        weekdays,
        updatedById: actorId,
      });
      await manager.save(FiguresRandomColumnEntity, columns);
    });
  }

  async markRun(day: string) {
    await this.dataSource.manager.update(
      FiguresRandomSettingsEntity,
      settingsId,
      { lastRun: day },
    );
  }
}
