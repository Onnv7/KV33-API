import type { DataSource, EntityManager } from 'typeorm';
import { FacilityEntity } from '../../../database/entities/facility.entity';
import { OutreachEntity } from '../../../database/entities/outreach.entity';
import { WardEntity } from '../../../database/entities/ward.entity';
import { TypeOrmCatalogStore } from './typeorm-catalog-store';

function setup(ward: { id: string; name: string; isActive: boolean } | null) {
  const manager = {
    findOne: jest.fn().mockResolvedValue(ward),
    update: jest.fn().mockResolvedValue(undefined),
    existsBy: jest.fn().mockResolvedValue(false),
    delete: jest.fn().mockResolvedValue(undefined),
  };
  const transaction = jest.fn(
    (work: (entityManager: EntityManager) => Promise<unknown>) =>
      work(manager as unknown as EntityManager),
  );
  const store = new TypeOrmCatalogStore({
    transaction,
    manager,
  } as unknown as DataSource);
  return { manager, transaction, store };
}

const diAn = { id: 'w1', name: 'Dĩ An', isActive: true };

it('renames a ward on facilities and outreach in the same transaction', async () => {
  const { manager, transaction, store } = setup(diAn);
  await store.update('wards', 'w1', { name: 'Dĩ An Mới' });
  expect(transaction).toHaveBeenCalledTimes(1);
  expect(manager.update).toHaveBeenCalledWith(
    WardEntity,
    { id: 'w1' },
    { name: 'Dĩ An Mới' },
  );
  expect(manager.update).toHaveBeenCalledWith(
    FacilityEntity,
    { ward: 'Dĩ An' },
    { ward: 'Dĩ An Mới' },
  );
  expect(manager.update).toHaveBeenCalledWith(
    OutreachEntity,
    { ward: 'Dĩ An' },
    { ward: 'Dĩ An Mới' },
  );
});

it('leaves facility wards alone when only hiding a ward', async () => {
  const { manager, store } = setup(diAn);
  await store.update('wards', 'w1', { isActive: false });
  expect(manager.update).toHaveBeenCalledTimes(1);
  expect(manager.update).toHaveBeenCalledWith(
    WardEntity,
    { id: 'w1' },
    { isActive: false },
  );
});

it('refuses to delete a ward that outreach rows use', async () => {
  const { manager, store } = setup(diAn);
  manager.existsBy.mockImplementation((entity) =>
    Promise.resolve(entity === OutreachEntity),
  );
  await expect(store.remove('wards', 'w1')).rejects.toMatchObject({
    reason: 'in-use',
  });
  expect(manager.delete).not.toHaveBeenCalled();
});

it('deletes an unused ward', async () => {
  const { manager, store } = setup(diAn);
  await store.remove('wards', 'w1');
  expect(manager.existsBy).toHaveBeenCalledWith(FacilityEntity, {
    ward: 'Dĩ An',
  });
  expect(manager.delete).toHaveBeenCalledWith(WardEntity, { id: 'w1' });
});

it('reports a duplicate ward name', async () => {
  const { manager, store } = setup(diAn);
  manager.update.mockRejectedValueOnce(
    Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
  );
  await expect(
    store.update('wards', 'w1', { name: 'Đông Hòa' }),
  ).rejects.toMatchObject({ reason: 'duplicate' });
});
