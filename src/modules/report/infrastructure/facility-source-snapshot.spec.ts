import type { EntityManager } from 'typeorm';
import type { TableColumn } from '../../table-column/domain/table-column';
import { facilitySourceSnapshot } from './facility-source-snapshot';

it('keeps only requested source keys including missing values', async () => {
  const query = {
    expressionMap: { joinAttributes: [] },
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({
      facilityValues: { custom: 'saved', other: 'excluded' },
      src_ward: 'Ward',
    }),
  };
  const manager = {
    createQueryBuilder: jest.fn().mockReturnValue(query),
  } as unknown as EntityManager;
  const columns = [
    { sourceKey: 'custom' },
    { sourceKey: 'ward' },
    { sourceKey: 'industry' },
    { sourceKey: null, id: 'other' },
  ] as TableColumn[];
  await expect(
    facilitySourceSnapshot(manager, 'facility-1', columns),
  ).resolves.toEqual({
    custom: 'saved',
    ward: 'Ward',
    industry: null,
  });
});

it('returns null without querying when there are no source columns', async () => {
  const createQueryBuilder = jest.fn();
  const manager = { createQueryBuilder } as unknown as EntityManager;
  await expect(
    facilitySourceSnapshot(manager, 'facility-1', []),
  ).resolves.toBeNull();
  expect(createQueryBuilder).not.toHaveBeenCalled();
});
