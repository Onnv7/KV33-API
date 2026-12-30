import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { DailyFiguresEntity } from '../../../database/entities/daily-figures.entity';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { lockTableColumns } from '../../table-column/infrastructure/table-column-lock';
import type {
  FiguresRange,
  FiguresStore,
  FiguresTransaction,
} from '../application/figures-port';
import type { FiguresOfficer } from '../domain/figures-rules';
import { queryFiguresDay, queryFiguresSummary } from './figures-queries';

async function figuresTransaction(
  manager: EntityManager,
  day: string,
): Promise<FiguresTransaction> {
  const rows = manager.getRepository(DailyFiguresEntity);
  const existing = await rows
    .createQueryBuilder('figures')
    .select([
      'figures.id',
      'figures.officerId',
      'figures.customValues',
      'figures.generatedKeys',
    ])
    .where('figures.day = :day', { day })
    .setLock('pessimistic_write')
    .getMany();

  return {
    rows: existing,
    officer: async (id) => {
      const officer = await manager
        .createQueryBuilder(AccountEntity, 'account')
        .innerJoin('account.role', 'role')
        .select('account.id', 'id')
        .addSelect('account.status', 'status')
        .addSelect('role.name', 'role')
        .where('account.id = :id', { id })
        .setLock('pessimistic_read')
        .getRawOne<FiguresOfficer & { id: string }>();
      return officer ?? null;
    },
    customValues: (previous, changes) =>
      applyCustomValues(
        manager,
        'figures',
        previous?.id ?? null,
        previous?.customValues ?? null,
        changes,
        undefined,
        {
          isOptional: (_columns, _column, values) =>
            Object.keys(values).length === 0,
          finalize: (_columns, values) => values,
        },
        true,
      ),
    save: async (previous, officerId, customValues, actorId, generatedKeys) => {
      const actor = actorId ? { id: actorId } : null;
      const updated = {
        customValues,
        generatedKeys,
        editedBy: actor,
        updatedAt: new Date(),
      };
      if (previous) {
        await rows.update(previous.id, updated);
      } else {
        await rows.save({
          ...updated,
          day,
          officerId,
          createdBy: actor,
        });
      }
    },
    remove: async (id) => {
      await rows.delete(id);
    },
    read: () => queryFiguresDay(manager, day),
  };
}

@Injectable()
export class TypeOrmFiguresStore implements FiguresStore {
  constructor(private readonly dataSource: DataSource) {}

  day(day: string) {
    return queryFiguresDay(this.dataSource.manager, day);
  }

  summary(range: FiguresRange) {
    return queryFiguresSummary(this.dataSource.manager, range);
  }

  change<T>(
    day: string,
    operation: (transaction: FiguresTransaction) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await lockTableColumns(manager, 'pessimistic_write');
      return operation(await figuresTransaction(manager, day));
    });
  }
}
