import type { EntityManager } from 'typeorm';
import { FieldEntity } from '../../../database/entities/field.entity';
import { IndustryEntity } from '../../../database/entities/industry.entity';
import type { FieldRepository } from './field.repository';
import type { IndustryRepository } from './industry.repository';
import { TypeOrmIndustryStore } from './typeorm-industry-store';

function setup() {
  const query = {
    where: jest.fn().mockReturnThis(),
    getExists: jest.fn().mockResolvedValue(false),
  };
  const manager = {
    findOne: jest.fn().mockResolvedValue({ id: 'x' }),
    existsBy: jest.fn().mockResolvedValue(false),
    insert: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn().mockReturnValue(query),
    transaction: jest.fn(),
  };
  manager.transaction.mockImplementation(
    (work: (entityManager: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
  );
  const store = new TypeOrmIndustryStore(
    { manager } as unknown as FieldRepository,
    { manager } as unknown as IndustryRepository,
  );
  return { manager, query, store };
}

it('refuses a field code that already exists', async () => {
  const { manager, store } = setup();
  manager.existsBy.mockResolvedValue(true);
  await expect(
    store.addField({ code: 'LV01', name: 'Lĩnh vực mới' }),
  ).rejects.toMatchObject({ reason: 'duplicate' });
  expect(manager.existsBy).toHaveBeenCalledWith(FieldEntity, { code: 'LV01' });
  expect(manager.insert).not.toHaveBeenCalled();
});

it('refuses an industry code that already exists', async () => {
  const { manager, store } = setup();
  manager.existsBy.mockImplementation((entity) =>
    Promise.resolve(entity === FieldEntity || entity === IndustryEntity),
  );
  await expect(
    store.addIndustry({ code: 'NG01', name: 'Ngành mới', fieldId: 'f1' }),
  ).rejects.toMatchObject({ reason: 'duplicate' });
  expect(manager.insert).not.toHaveBeenCalled();
});

it('maps a duplicate name from the database to duplicate', async () => {
  const { manager, store } = setup();
  manager.insert.mockRejectedValueOnce(
    Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
  );
  await expect(
    store.addField({ code: 'LV09', name: 'Trùng tên' }),
  ).rejects.toMatchObject({ reason: 'duplicate' });
});

it('refuses to delete a field that still has industries', async () => {
  const { manager, store } = setup();
  manager.existsBy.mockResolvedValue(true);
  await expect(store.removeField('f1')).rejects.toMatchObject({
    reason: 'in-use',
  });
  expect(manager.existsBy).toHaveBeenCalledWith(IndustryEntity, {
    field: { id: 'f1' },
  });
  expect(manager.delete).not.toHaveBeenCalled();
});

it('refuses to delete an industry referenced by any facility row', async () => {
  const { manager, query, store } = setup();
  query.getExists.mockResolvedValue(true);
  await expect(store.removeIndustry('i1')).rejects.toMatchObject({
    reason: 'in-use',
  });
  expect(query.where).toHaveBeenCalledWith('facility.industry_id = :id', {
    id: 'i1',
  });
  expect(manager.delete).not.toHaveBeenCalled();
});

it('hides an industry and moves it to another field', async () => {
  const { manager, store } = setup();
  manager.existsBy.mockResolvedValue(true);
  await store.updateIndustry('i1', { isActive: false, fieldId: 'f2' });
  expect(manager.update).toHaveBeenCalledWith(
    IndustryEntity,
    { id: 'i1' },
    { isDeleted: true, field: { id: 'f2' } },
  );
});
