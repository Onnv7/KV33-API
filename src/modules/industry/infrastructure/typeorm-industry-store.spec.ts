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
    findOne: jest.fn().mockResolvedValue({ id: 'x', code: 'LV06' }),
    find: jest.fn().mockResolvedValue([]),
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

it('marks fields as used only when a facility references an industry', async () => {
  const query = {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([{ id: 'used' }]),
  };
  const records = {
    find: jest.fn().mockResolvedValue([
      { id: 'used', code: 'LV01', name: 'Used', isDeleted: false },
      { id: 'unused', code: 'LV02', name: 'Unused', isDeleted: false },
    ]),
  };
  const industries = { createQueryBuilder: jest.fn().mockReturnValue(query) };
  const store = new TypeOrmIndustryStore(
    records as unknown as FieldRepository,
    industries as unknown as IndustryRepository,
  );
  await expect(store.managedFields()).resolves.toEqual([
    { id: 'used', code: 'LV01', name: 'Used', isActive: true, inUse: true },
    {
      id: 'unused',
      code: 'LV02',
      name: 'Unused',
      isActive: true,
      inUse: false,
    },
  ]);
  expect(query.innerJoin).toHaveBeenCalledWith(
    expect.anything(),
    'facility',
    'facility.industry_id = industry.id',
  );
});

it('generates the next field code', async () => {
  const { manager, store } = setup();
  manager.find.mockResolvedValue(
    Array.from({ length: 8 }, (_, i) => ({
      code: `LV${String(i + 1).padStart(2, '0')}`,
    })),
  );
  await store.addField({ name: 'New field' });
  expect(manager.insert).toHaveBeenCalledWith(FieldEntity, {
    code: 'LV09',
    name: 'New field',
  });
});

it('generates the next industry code while locking its field', async () => {
  const { manager, store } = setup();
  manager.find.mockResolvedValue([
    { code: 'LV06-10' },
    { code: 'LV06-100' },
    { code: 'LV01-99' },
  ]);
  await store.addIndustry({ name: 'New industry', fieldId: 'f1' });
  expect(manager.findOne).toHaveBeenCalledWith(FieldEntity, {
    where: { id: 'f1' },
    lock: { mode: 'pessimistic_write' },
  });
  expect(manager.insert).toHaveBeenCalledWith(IndustryEntity, {
    code: 'LV06-11',
    name: 'New industry',
    field: { id: 'f1' },
  });
});

it('rejects exhausted codes', async () => {
  const { manager, store } = setup();
  manager.find.mockResolvedValue([{ code: 'LV99' }]);
  await expect(store.addField({ name: 'New' })).rejects.toMatchObject({
    reason: 'invalid',
  });
  manager.find.mockResolvedValue([{ code: 'LV06-99' }]);
  await expect(
    store.addIndustry({ name: 'New', fieldId: 'f1' }),
  ).rejects.toMatchObject({ reason: 'invalid' });
});

it('maps a duplicate name from the database to duplicate', async () => {
  const { manager, store } = setup();
  manager.insert.mockRejectedValueOnce(
    Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
  );
  await expect(store.addField({ name: 'Duplicate' })).rejects.toMatchObject({
    reason: 'duplicate',
  });
});

it('deletes unused industries before their field', async () => {
  const { manager, query, store } = setup();
  await store.removeField('f1');
  expect(query.where).toHaveBeenCalledWith(
    'facility.industry_id IN (SELECT id FROM industry WHERE field_id = :id)',
    { id: 'f1' },
  );
  expect(manager.delete.mock.calls).toEqual([
    [IndustryEntity, { field: { id: 'f1' } }],
    [FieldEntity, { id: 'f1' }],
  ]);
});

it('refuses to delete a field with an industry referenced by a facility', async () => {
  const { manager, query, store } = setup();
  query.getExists.mockResolvedValue(true);
  await expect(store.removeField('f1')).rejects.toMatchObject({
    reason: 'in-use',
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
