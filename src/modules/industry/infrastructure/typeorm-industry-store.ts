import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { FieldEntity } from '../../../database/entities/field.entity';
import { IndustryEntity } from '../../../database/entities/industry.entity';
import { FieldRepository } from './field.repository';
import { IndustryRepository } from './industry.repository';
import {
  IndustryError,
  type IndustryStore,
  type IndustryUpdate,
  type Field,
  type FieldChange,
  type FieldDraft,
  type IndustryChange,
  type IndustryDraft,
} from '../application/industry-port';

function visible(field: FieldEntity): Field {
  return {
    ...field,
    industryList: field.industryList.filter(({ isDeleted }) => !isDeleted),
  };
}

async function rejectDuplicates<T>(write: Promise<T>) {
  try {
    return await write;
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      error.code === 'ER_DUP_ENTRY'
    )
      throw new IndustryError('duplicate');
    throw error;
  }
}

function hiddenChange({ name, isActive }: FieldChange) {
  return {
    ...(name === undefined ? {} : { name }),
    ...(isActive === undefined ? {} : { isDeleted: !isActive }),
  };
}

async function lockOne(
  manager: EntityManager,
  entity: typeof FieldEntity | typeof IndustryEntity,
  id: string,
) {
  const item = await manager.findOne(entity, {
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!item) throw new IndustryError('not-found');
  return item;
}

async function existingField(manager: EntityManager, id: string) {
  if (!(await manager.existsBy(FieldEntity, { id })))
    throw new IndustryError('not-found');
}

@Injectable()
export class TypeOrmIndustryStore implements IndustryStore {
  constructor(
    private readonly records: FieldRepository,
    private readonly industries: IndustryRepository,
  ) {}
  async fields() {
    const fields = await this.records.find({
      where: { isDeleted: false },
      relations: { industryList: true },
    });
    return fields.map(visible);
  }
  async field(filter: { id: string } | { code: string }) {
    const field = await this.records.findOne({
      where: { ...filter, isDeleted: false },
      relations: { industryList: true },
    });
    return field && visible(field);
  }
  statistics(batchId: string, accountId?: string) {
    return this.industries.getFieldStatistics(batchId, accountId);
  }

  async save(field: Field, update: IndustryUpdate) {
    await this.records.save(Object.assign(field, update));
  }

  async managedFields() {
    const [fields, used] = await Promise.all([
      this.records.find({ order: { code: 'ASC' } }),
      this.industries
        .createQueryBuilder('industry')
        .select('DISTINCT industry.field_id', 'id')
        .getRawMany<{ id: string }>(),
    ]);
    const usedIds = new Set(used.map(({ id }) => id));
    return fields.map(({ id, code, name, isDeleted }) => ({
      id,
      code,
      name,
      isActive: !isDeleted,
      inUse: usedIds.has(id),
    }));
  }

  async managedIndustries() {
    const [industries, used] = await Promise.all([
      this.industries.find({
        relations: { field: true },
        order: { code: 'ASC' },
      }),
      this.industries.manager
        .createQueryBuilder(FacilityEntity, 'facility')
        .select('DISTINCT facility.industry_id', 'id')
        .where('facility.industry_id IS NOT NULL')
        .getRawMany<{ id: string }>(),
    ]);
    const usedIds = new Set(used.map(({ id }) => id));
    return industries.map(({ id, code, name, isDeleted, field }) => ({
      id,
      code,
      name,
      isActive: !isDeleted,
      inUse: usedIds.has(id),
      fieldId: field?.id ?? '',
      fieldName: field?.name ?? '',
    }));
  }

  async addField({ code, name }: FieldDraft) {
    await rejectDuplicates(
      this.records.manager.transaction(async (manager) => {
        if (await manager.existsBy(FieldEntity, { code }))
          throw new IndustryError('duplicate');
        await manager.insert(FieldEntity, { code, name });
      }),
    );
  }

  async updateField(id: string, change: FieldChange) {
    await rejectDuplicates(
      this.records.manager.transaction(async (manager) => {
        await lockOne(manager, FieldEntity, id);
        await manager.update(FieldEntity, { id }, hiddenChange(change));
      }),
    );
  }

  async removeField(id: string) {
    await this.records.manager.transaction(async (manager) => {
      await lockOne(manager, FieldEntity, id);
      if (await manager.existsBy(IndustryEntity, { field: { id } }))
        throw new IndustryError('in-use');
      await manager.delete(FieldEntity, { id });
    });
  }

  async addIndustry({ code, name, fieldId }: IndustryDraft) {
    await rejectDuplicates(
      this.records.manager.transaction(async (manager) => {
        await existingField(manager, fieldId);
        if (await manager.existsBy(IndustryEntity, { code }))
          throw new IndustryError('duplicate');
        await manager.insert(IndustryEntity, {
          code,
          name,
          field: { id: fieldId },
        });
      }),
    );
  }

  async updateIndustry(id: string, { fieldId, ...change }: IndustryChange) {
    await rejectDuplicates(
      this.records.manager.transaction(async (manager) => {
        await lockOne(manager, IndustryEntity, id);
        if (fieldId !== undefined) await existingField(manager, fieldId);
        await manager.update(
          IndustryEntity,
          { id },
          {
            ...hiddenChange(change),
            ...(fieldId === undefined ? {} : { field: { id: fieldId } }),
          },
        );
      }),
    );
  }

  async removeIndustry(id: string) {
    await this.records.manager.transaction(async (manager) => {
      await lockOne(manager, IndustryEntity, id);
      const used = await manager
        .createQueryBuilder(FacilityEntity, 'facility')
        .where('facility.industry_id = :id', { id })
        .getExists();
      if (used) throw new IndustryError('in-use');
      await manager.delete(IndustryEntity, { id });
    });
  }
}
