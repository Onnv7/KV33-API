import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { WardEntity } from '../../../database/entities/ward.entity';
import {
  CatalogError,
  type CatalogChange,
  type CatalogStore,
} from '../application/catalog-port';
import type { CatalogName } from '../domain/catalog-item';

type Item = { id: string; name: string; isActive: boolean };

type CatalogSource = {
  entity: typeof InspectionTypeEntity | typeof WardEntity;
  used: (manager: EntityManager) => Promise<(item: Item) => boolean>;
  inUse: (manager: EntityManager, item: Item) => Promise<boolean>;
  rename?: (manager: EntityManager, from: string, to: string) => Promise<void>;
};

const wardTables = [FacilityEntity, OutreachEntity] as const;

const catalogs: Record<CatalogName, CatalogSource> = {
  'inspection-types': {
    entity: InspectionTypeEntity,
    async used(manager) {
      const rows = await manager
        .createQueryBuilder(InspectionEntity, 'inspection')
        .innerJoin('inspection.type', 'item')
        .select('DISTINCT item.id', 'id')
        .getRawMany<{ id: string }>();
      const ids = new Set(rows.map(({ id }) => id));
      return ({ id }) => ids.has(id);
    },
    inUse(manager, { id }) {
      return manager
        .createQueryBuilder(InspectionEntity, 'inspection')
        .innerJoin('inspection.type', 'item')
        .where('item.id = :id', { id })
        .getExists();
    },
  },
  wards: {
    entity: WardEntity,
    async used(manager) {
      const lists = await Promise.all(
        wardTables.map((table) =>
          manager
            .createQueryBuilder(table, 'source')
            .select('DISTINCT source.ward', 'ward')
            .where('source.ward IS NOT NULL')
            .getRawMany<{ ward: string }>(),
        ),
      );
      const names = new Set(lists.flat().map(({ ward }) => ward));
      return ({ name }) => names.has(name);
    },
    async inUse(manager, { name }) {
      for (const table of wardTables)
        if (await manager.existsBy(table, { ward: name })) return true;
      return false;
    },
    async rename(manager, from, to) {
      for (const table of wardTables)
        await manager.update(table, { ward: from }, { ward: to });
    },
  },
};

async function rejectDuplicates(write: Promise<unknown>) {
  try {
    await write;
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      error.code === 'ER_DUP_ENTRY'
    )
      throw new CatalogError('duplicate');
    throw error;
  }
}

@Injectable()
export class TypeOrmCatalogStore implements CatalogStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  findVisible(catalog: CatalogName) {
    return this.dataSource.manager.find(catalogs[catalog].entity, {
      select: { id: true, name: true },
      where: { isActive: true },
      order: { name: 'ASC' },
    });
  }

  async findAll(catalog: CatalogName) {
    const { manager } = this.dataSource;
    const source = catalogs[catalog];
    const [items, used] = await Promise.all([
      manager.find(source.entity, { order: { name: 'ASC' } }),
      source.used(manager),
    ]);
    return items.map((item) => ({
      id: item.id,
      name: item.name,
      isActive: item.isActive,
      inUse: used(item),
    }));
  }

  async add(catalog: CatalogName, name: string) {
    await rejectDuplicates(
      this.dataSource.manager.insert(catalogs[catalog].entity, { name }),
    );
  }

  async update(catalog: CatalogName, id: string, change: CatalogChange) {
    const { entity, rename } = catalogs[catalog];
    await rejectDuplicates(
      this.dataSource.transaction(async (manager) => {
        const item = await manager.findOne(entity, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!item) throw new CatalogError('not-found');
        await manager.update(entity, { id }, change);
        if (rename && change.name !== undefined && change.name !== item.name)
          await rename(manager, item.name, change.name);
      }),
    );
  }

  async remove(catalog: CatalogName, id: string) {
    const { entity, inUse } = catalogs[catalog];
    await this.dataSource.transaction(async (manager) => {
      const item = await manager.findOne(entity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new CatalogError('not-found');
      if (await inUse(manager, item)) throw new CatalogError('in-use');
      await manager.delete(entity, { id });
    });
  }
}
