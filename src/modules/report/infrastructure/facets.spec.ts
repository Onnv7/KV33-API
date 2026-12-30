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
    ward: ['none'],
    industry: ['none'],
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

it.each([
  ['field', 'facetField.id'],
  ['industry', 'facetIndustry.id'],
  ['ward', "NULLIF(TRIM(facility.ward), '')"],
  ['type', 'facetType.id'],
  ['officer', 'officer.id'],
] as const)('filters %s by any of several values', (facet, id) => {
  const query = builder();
  applyFacetFilters(query as unknown as SelectQueryBuilder<InspectionEntity>, {
    [facet]: ['a', 'b', 'a'],
    columnFacets: [],
  });
  expect(query.andWhere).toHaveBeenCalledWith(
    `${id} IN (:...filter_${facet})`,
    {
      [`filter_${facet}`]: ['a', 'b'],
    },
  );
});

it('mixes none with values as IS NULL OR IN', () => {
  const query = builder();
  applyFacetFilters(query as unknown as SelectQueryBuilder<InspectionEntity>, {
    type: ['none', 'periodic'],
    columnFacets: [],
  });
  expect(query.andWhere).toHaveBeenCalledWith(
    '(facetType.id IS NULL OR facetType.id IN (:...filter_type))',
    { filter_type: ['periodic'] },
  );
});

it('filters built-in facility sources with the source value expressions', () => {
  const query = builder();
  applyFacetFilters(query as unknown as SelectQueryBuilder<InspectionEntity>, {
    source: [
      'ward:Phường A',
      'ward:none',
      'industry:Kho',
      'managementOfficer:Nguyễn Văn B',
    ],
    columnFacets: [],
  });
  const calls = query.andWhere.mock.calls as [string, unknown?][];
  expect(calls).toEqual(
    expect.arrayContaining([
      [
        "(NULLIF(TRIM(facility.ward), '') IS NULL OR NULLIF(TRIM(facility.ward), '') IN (:...source_ward))",
        { source_ward: ['Phường A'] },
      ],
      [
        "NULLIF(TRIM(sourceIndustry.name), '') IN (:...source_industry)",
        { source_industry: ['Kho'] },
      ],
      [
        expect.stringContaining('FROM management_history source_history'),
        { source_managementOfficer: ['Nguyễn Văn B'] },
      ],
    ]),
  );
  expect(query.leftJoin).toHaveBeenCalledWith(
    'facility.industry',
    'sourceIndustry',
  );
});

it('rejects unknown facility source keys', () => {
  const query = builder();
  applyFacetFilters(query as unknown as SelectQueryBuilder<InspectionEntity>, {
    source: ['name:x'],
    columnFacets: [],
  });
  expect(query.andWhere).toHaveBeenCalledWith('1 = 0');
});
