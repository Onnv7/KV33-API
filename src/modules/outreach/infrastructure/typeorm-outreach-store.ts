import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { applyCustomValues } from '../../table-column/infrastructure/apply-custom-values';
import { visibleColumns } from '../../table-column/infrastructure/column-filters';
import {
  columnRows,
  lockTableColumns,
} from '../../table-column/infrastructure/table-column-lock';
import type {
  OutreachListQuery,
  OutreachStore,
  OutreachSummaryQuery,
  OutreachTransaction,
} from '../application/outreach-port';
import type { OutreachOfficer } from '../domain/outreach-rules';
import {
  outreachOf,
  queryOutreachOfficers,
  queryOutreach,
  queryOutreachSummary,
} from './outreach-queries';

function outreachTransaction(manager: EntityManager): OutreachTransaction {
  const rows = manager.getRepository(OutreachEntity);
  return {
    find: (id) =>
      rows.findOne({
        where: { id },
        select: { id: true, officerId: true, day: true, customValues: true },
        lock: { mode: 'pessimistic_write' },
      }),
    officer: async (id) => {
      const officer = await manager
        .createQueryBuilder(AccountEntity, 'account')
        .innerJoin('account.role', 'role')
        .select('account.status', 'status')
        .addSelect('role.name', 'role')
        .where('account.id = :id', { id })
        .setLock('pessimistic_read')
        .getRawOne<OutreachOfficer>();
      return officer ?? null;
    },
    facilityName: async (id) => {
      const facility = await manager.findOne(FacilityEntity, {
        where: { id, isDeleted: false },
        select: { id: true, name: true },
        lock: { mode: 'pessimistic_read' },
      });
      return facility?.name ?? null;
    },
    organisationRules: async () => {
      const column = await columnRows(manager, 'outreach')
        .andWhere('column.builtinKey = :key', { key: 'organisation' })
        .getOne();
      return column?.rules ?? {};
    },
    save: async (previous, fields, actorId, changes) => {
      const customValues = await applyCustomValues(
        manager,
        'outreach',
        previous?.id ?? null,
        previous?.customValues ?? null,
        changes,
        undefined,
        undefined,
        true,
      );
      const updated = {
        ...fields,
        customValues,
        editedBy: { id: actorId },
        updatedAt: new Date(),
      };
      let id = previous?.id;
      if (id) {
        await rows.update(id, updated);
      } else {
        const row = await rows.save({ ...updated, createdBy: { id: actorId } });
        id = row.id;
      }
      const row = await rows.findOneOrFail({
        where: { id },
        relations: { officer: { profile: true }, editedBy: { profile: true } },
      });
      return outreachOf(row, await visibleColumns(manager, 'outreach'));
    },
    remove: async (id) => {
      await rows.delete(id);
    },
  };
}

@Injectable()
export class TypeOrmOutreachStore implements OutreachStore {
  constructor(private readonly dataSource: DataSource) {}

  list(query: OutreachListQuery) {
    return queryOutreach(this.dataSource.manager, query);
  }

  summary(query: OutreachSummaryQuery) {
    return queryOutreachSummary(this.dataSource.manager, query);
  }

  officers() {
    return queryOutreachOfficers(this.dataSource.manager);
  }

  change<T>(
    operation: (transaction: OutreachTransaction) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await lockTableColumns(manager, 'pessimistic_write');
      return operation(outreachTransaction(manager));
    });
  }
}
