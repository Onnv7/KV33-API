import type { EntityManager } from 'typeorm';
import { TableColumnEntity } from '../../../database/entities/table-column.entity';
import type { ColumnTable } from '../domain/table-column';

const lockKey = { tableName: 'facility', builtinKey: '__lock__' } as const;
type ColumnLockMode = 'pessimistic_read' | 'pessimistic_write';

export async function initializeTableColumnLock(manager: EntityManager) {
  await manager
    .createQueryBuilder()
    .insert()
    .into(TableColumnEntity)
    .values({
      ...lockKey,
      label: '',
      type: null,
      required: false,
      options: null,
      position: -1,
      hidden: true,
    })
    .orIgnore()
    .execute();
}

export async function lockTableColumns(
  manager: EntityManager,
  mode: ColumnLockMode,
) {
  await manager.getRepository(TableColumnEntity).findOneOrFail({
    where: lockKey,
    lock: { mode },
  });
}

export function columnRows(manager: EntityManager, table: ColumnTable) {
  return manager
    .getRepository(TableColumnEntity)
    .createQueryBuilder('column')
    .where('column.tableName = :table', { table })
    .andWhere('(column.builtinKey IS NULL OR column.builtinKey <> :lockKey)', {
      lockKey: lockKey.builtinKey,
    });
}
