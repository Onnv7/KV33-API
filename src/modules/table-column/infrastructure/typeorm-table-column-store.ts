import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ColumnGroupEntity } from '../../../database/entities/column-group.entity';
import { TableColumnEntity } from '../../../database/entities/table-column.entity';
import type {
  PositionedColumn,
  TableColumnStore,
  TableColumnTransaction,
} from '../application/table-column-port';
import { builtinFields, defaultColumns } from '../domain/builtin-columns';
import type {
  ColumnTable,
  ColumnUsage,
  ManagedTableColumn,
  TableColumn,
} from '../domain/table-column';
import { facilitySourceKeys } from '../domain/table-column';
import { customColumn } from './apply-custom-values';
import {
  columnConflicts,
  columnPath,
  dataTables,
  valueColumns,
} from './column-rows';
import {
  columnRows,
  initializeTableColumnLock,
  lockTableColumns,
} from './table-column-lock';

const filledRows = {
  facility: 'is_deleted = 0',
  report: 'reportedAt IS NOT NULL',
  penalty: 'TRUE',
  outreach: 'TRUE',
  figures: 'TRUE',
  schedule: 'TRUE',
} satisfies Record<ColumnTable, string>;

export function effectiveColumns(
  table: ColumnTable,
  rows: TableColumnEntity[],
) {
  const overrides = new Map(
    rows
      .filter((row) => row.builtinKey !== null)
      .map((row) => [row.builtinKey, row]),
  );
  const builtins = defaultColumns(table).map(
    (column, index): PositionedColumn => {
      const row = overrides.get(column.id);
      return {
        ...column,
        color: row?.color ?? null,
        groupId: row?.groupId ?? null,
        label: row?.label ?? column.label,
        rules: row?.rules ?? {},
        fields: builtinFields(table, column.id, row?.rules ?? {}),
        hidden: column.locked ? false : (row?.hidden ?? column.hidden),
        position: row?.position ?? index,
      };
    },
  );
  const custom = rows
    .filter((row) => row.builtinKey === null)
    .map((row) => ({ ...customColumn(row), position: row.position }));
  return [...builtins, ...custom].sort((a, b) => a.position - b.position);
}

function publicColumn(column: PositionedColumn): TableColumn {
  return {
    id: column.id,
    sourceKey: column.sourceKey ?? null,
    builtin: column.builtin,
    color: column.color,
    groupId: column.groupId,
    role: column.role,
    linkedRole: column.linkedRole,
    label: column.label,
    type: column.type,
    required: column.required,
    rules: column.rules,
    options: column.options,
    hidden: column.hidden,
    locked: column.locked,
    fields: column.fields,
  };
}

async function columnUsage(
  manager: EntityManager,
  table: ColumnTable,
  column: TableColumn,
): Promise<ColumnUsage> {
  if (column.builtin) {
    return { usageCount: 0, emptyCount: 0, usedOptionIds: [] };
  }

  const path = columnPath(column);
  const counts = column.options.map(
    (_, index) =>
      `SUM(JSON_CONTAINS(${valueColumns[table]}, JSON_QUOTE(?), ?)) AS option_${index}`,
  );
  const select = ['COUNT(*) AS usageCount', ...counts].join(', ');
  const [usage] = await manager.query<Record<string, string | number | null>[]>(
    `SELECT ${select} FROM \`${dataTables[table]}\` WHERE JSON_CONTAINS_PATH(${valueColumns[table]}, 'one', ?) = 1`,
    [...column.options.flatMap(({ id }) => [id, path]), path],
  );
  const [{ emptyCount }] = await manager.query<
    { emptyCount: string | number }[]
  >(
    `SELECT COUNT(*) AS emptyCount FROM \`${dataTables[table]}\` WHERE ${filledRows[table]} AND COALESCE(JSON_CONTAINS_PATH(${valueColumns[table]}, 'one', ?), 0) = 0`,
    [path],
  );
  if (table === 'facility' && column.role === 'facilityStatus') {
    const [history] = await manager.query<
      Record<string, string | number | null>[]
    >(
      `SELECT COUNT(*) AS usageCount${column.options
        .map((_, index) => `, SUM(facility_status = ?) AS option_${index}`)
        .join('')} FROM inspection WHERE facility_status IS NOT NULL`,
      column.options.map(({ id }) => id),
    );
    usage.usageCount = Number(usage.usageCount) + Number(history.usageCount);
    column.options.forEach((_, index) => {
      usage[`option_${index}`] =
        Number(usage[`option_${index}`]) + Number(history[`option_${index}`]);
    });
  }
  return {
    usageCount: Number(usage.usageCount),
    emptyCount: Number(emptyCount),
    usedOptionIds: column.options
      .filter((_, index) => Number(usage[`option_${index}`]) > 0)
      .map(({ id }) => id),
  };
}

@Injectable()
export class TypeOrmTableColumnStore implements TableColumnStore, OnModuleInit {
  constructor(private readonly dataSource: DataSource) {}

  onModuleInit() {
    return initializeTableColumnLock(this.dataSource.manager);
  }

  groups(table: ColumnTable) {
    return this.dataSource.getRepository(ColumnGroupEntity).find({
      where: { tableName: table },
      order: { position: 'ASC' },
    });
  }

  async list(table: ColumnTable) {
    const rows = await columnRows(this.dataSource.manager, table).getMany();
    const columns = effectiveColumns(table, rows).map(publicColumn);
    if (!['penalty', 'report', 'outreach', 'schedule'].includes(table))
      return columns;
    const facility = await columnRows(this.dataSource.manager, 'facility')
      .andWhere('column.builtinKey IS NULL')
      .andWhere('column.hidden = 0')
      .getMany();
    return columns.filter(
      (column) =>
        (column.sourceKey == null ||
          facilitySourceKeys.includes(
            column.sourceKey as (typeof facilitySourceKeys)[number],
          ) ||
          facility.some((source) => source.id === column.sourceKey)) &&
        (!column.linkedRole ||
          facility.some(
            (source) =>
              source.role === column.linkedRole &&
              (column.linkedRole !== 'facilityStatus' ||
                source.type === 'SELECT'),
          )),
    );
  }

  manage(table: ColumnTable) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const rows = await columnRows(manager, table).getMany();
      const columns: ManagedTableColumn[] = [];
      for (const column of effectiveColumns(table, rows)) {
        columns.push({
          ...publicColumn(column),
          ...(await columnUsage(manager, table, column)),
        });
      }
      return columns;
    });
  }

  change(
    table: ColumnTable,
    operation: (transaction: TableColumnTransaction) => Promise<void>,
  ) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await lockTableColumns(manager, 'pessimistic_write');
      const rows = await columnRows(manager, table)
        .setLock('pessimistic_write')
        .getMany();
      const repository = manager.getRepository(TableColumnEntity);
      const groupRepository = manager.getRepository(ColumnGroupEntity);
      const groups = await groupRepository.find({
        where: { tableName: table },
        order: { position: 'ASC' },
      });
      const builtinIds = new Map(rows.map((row) => [row.builtinKey, row.id]));
      await operation({
        columns: effectiveColumns(table, rows),
        groups,
        saveGroups: async (items) => {
          await groupRepository.save(
            items.map((item) => ({ ...item, tableName: table })),
          );
        },
        removeGroup: async (id) => {
          await repository.update(
            { tableName: table, groupId: id },
            { groupId: null },
          );
          await groupRepository.delete({ id, tableName: table });
        },
        usage: (column) => columnUsage(manager, table, column),
        conflicts: (column) => columnConflicts(manager, table, column),
        save: async (columns) => {
          await repository.save(
            columns.map((column) => ({
              id: column.builtin ? builtinIds.get(column.id) : column.id,
              tableName: table,
              builtinKey: column.builtin ? column.id : null,
              sourceKey: column.sourceKey ?? null,
              role: column.role,
              groupId: column.groupId,
              label: column.label,
              color: column.color,
              type: column.type,
              required: column.required,
              rules: Object.keys(column.rules).length ? column.rules : null,
              options: column.options.length ? column.options : null,
              position: column.position,
              hidden: column.hidden,
            })),
          );
        },
        remove: async (id) => {
          await repository.delete({ id, tableName: table });
        },
      });
    });
  }
}
