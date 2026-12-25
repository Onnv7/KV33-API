import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { CoordinatingAgencyEntity } from '../../../database/entities/coordinating-agency.entity';
import { InspectionEntity } from '../../../database/entities/inspection.entity';
import { InspectionTypeEntity } from '../../../database/entities/inspection-type.entity';
import {
  CatalogError,
  type CatalogChange,
  type CatalogStore,
} from '../application/catalog-port';
import type { CatalogName } from '../domain/catalog-item';

const catalogs = {
  'inspection-types': { entity: InspectionTypeEntity, relation: 'type' },
  'coordinating-agencies': {
    entity: CoordinatingAgencyEntity,
    relation: 'coordinatingAgencies',
  },
} as const;

async function usedIds(manager: EntityManager, catalog: CatalogName) {
  const rows = await manager
    .createQueryBuilder(InspectionEntity, 'inspection')
    .innerJoin(`inspection.${catalogs[catalog].relation}`, 'item')
    .select('DISTINCT item.id', 'id')
    .getRawMany<{ id: string }>();
  return new Set(rows.map(({ id }) => id));
}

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
    const [items, used] = await Promise.all([
      manager.find(catalogs[catalog].entity, { order: { name: 'ASC' } }),
      usedIds(manager, catalog),
    ]);
    return items.map(({ id, name, isActive }) => ({
      id,
      name,
      isActive,
      inUse: used.has(id),
    }));
  }

  async add(catalog: CatalogName, name: string) {
    await rejectDuplicates(
      this.dataSource.manager.insert(catalogs[catalog].entity, { name }),
    );
  }

  async update(catalog: CatalogName, id: string, change: CatalogChange) {
    const { manager } = this.dataSource;
    const { entity } = catalogs[catalog];
    if (!(await manager.existsBy(entity, { id })))
      throw new CatalogError('not-found');
    await rejectDuplicates(manager.update(entity, { id }, change));
  }

  async remove(catalog: CatalogName, id: string) {
    const { entity, relation } = catalogs[catalog];
    await this.dataSource.transaction(async (manager) => {
      const item = await manager.findOne(entity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new CatalogError('not-found');
      const inUse = await manager
        .createQueryBuilder(InspectionEntity, 'inspection')
        .innerJoin(`inspection.${relation}`, 'item')
        .where('item.id = :id', { id })
        .getExists();
      if (inUse) throw new CatalogError('in-use');
      await manager.delete(entity, { id });
    });
  }
}
