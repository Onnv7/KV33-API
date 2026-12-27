import type { SelectQueryBuilder } from 'typeorm';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import { applyFacetFilters, selectFacets } from './facets';

function builder() {
  const query = {
    expressionMap: { joinAttributes: [] },
    clone: jest.fn(),
    leftJoin: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getRawMany: jest
      .fn()
      .mockResolvedValue([{ facetId: 'none', facetName: '', total: '2' }]),
  };
  query.clone.mockReturnValue(query);
  return query;
}

it('retains missing industries and wards in the existing none facets', async () => {
  const query = builder();
  const facets = await selectFacets<{ total: string }, { total: number }>(
    query as unknown as SelectQueryBuilder<InspectionEntity>,
    'total',
    ({ total }) => ({ total: Number(total) }),
  );
  expect(facets.ward).toEqual([{ id: 'none', name: 'Chưa có', total: 2 }]);
  expect(facets.industry).toEqual([{ id: 'none', name: 'Chưa có', total: 2 }]);
  expect(query.leftJoin).toHaveBeenCalledWith(
    'facility.industry',
    'facetIndustry',
  );
  expect(query.addSelect).toHaveBeenCalledWith(
    "COALESCE(NULLIF(TRIM(facility.ward), ''), 'none')",
    'facetId',
  );
});

it('filters missing ward and industry with IS NULL through left joins', () => {
  const query = builder();
  applyFacetFilters(query as unknown as SelectQueryBuilder<InspectionEntity>, {
    ward: 'none',
    industry: 'none',
    columnFacets: [],
  });
  expect(query.andWhere).toHaveBeenCalledWith(
    "NULLIF(TRIM(facility.ward), '') IS NULL",
  );
  expect(query.andWhere).toHaveBeenCalledWith('facetIndustry.id IS NULL');
  expect(query.leftJoin).toHaveBeenCalledWith(
    'facility.industry',
    'facetIndustry',
  );
});
