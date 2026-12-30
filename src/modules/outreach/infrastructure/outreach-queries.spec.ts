import type { EntityManager } from 'typeorm';
import type { TableColumn } from '../../table-column/domain/table-column';
import {
  visibleColumns,
  withColumnFacets,
} from '../../table-column/infrastructure/column-filters';
import { queryOutreach } from './outreach-queries';

jest.mock('../../table-column/infrastructure/column-filters', () => ({
  ...jest.requireActual<
    typeof import('../../table-column/infrastructure/column-filters')
  >('../../table-column/infrastructure/column-filters'),
  withColumnFacets: jest.fn(),
  visibleColumns: jest.fn(),
}));

const facilityColumn: TableColumn = {
  id: '0f8fad5b-d9cb-469f-a165-70867728950e',
  builtin: false,
  sourceKey: null,
  role: null,
  groupId: null,
  linkedRole: null,
  label: 'Loại hình',
  type: 'BOOLEAN',
  required: false,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: [],
  color: 'auto',
};

function builder() {
  return {
    expressionMap: { joinAttributes: [] },
    leftJoin: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(0),
    getRawAndEntities: jest.fn().mockResolvedValue({ entities: [], raw: [] }),
  };
}

async function run(filters: Record<string, unknown>) {
  const query = builder();
  const manager = {
    createQueryBuilder: () => query,
  } as unknown as EntityManager;
  jest.mocked(withColumnFacets).mockResolvedValue({
    ...filters,
    columnFacets: [{ table: 'facility', column: facilityColumn }],
  });
  jest.mocked(visibleColumns).mockResolvedValue([]);
  await queryOutreach(manager, { page: 1, pageSize: 10, ...filters });
  return { query, manager };
}

it('resolves outreach and facility columns', async () => {
  const { manager } = await run({});
  expect(withColumnFacets).toHaveBeenCalledWith(
    manager,
    ['outreach', 'facility'],
    expect.anything(),
  );
});

it.each([
  [['a'], 'outreach.officerId IN (:...officerId)', { officerId: ['a'] }],
  [
    ['a', 'b'],
    'outreach.officerId IN (:...officerId)',
    { officerId: ['a', 'b'] },
  ],
  [['none'], 'outreach.officerId IS NULL', undefined],
] as const)('filters officers %j', async (officerId, sql, params) => {
  const { query } = await run({ officerId: [...officerId] });
  expect(query.andWhere.mock.calls).toContainEqual(
    params ? [sql, params] : [sql],
  );
});

it.each([
  [['A'], "NULLIF(TRIM(outreach.ward), '') IN (:...ward)", { ward: ['A'] }],
  [['none'], "NULLIF(TRIM(outreach.ward), '') IS NULL", undefined],
  [
    ['none', 'A'],
    "(NULLIF(TRIM(outreach.ward), '') IS NULL OR NULLIF(TRIM(outreach.ward), '') IN (:...ward))",
    { ward: ['A'] },
  ],
] as const)('filters wards %j', async (ward, sql, params) => {
  const { query } = await run({ ward: [...ward] });
  expect(query.andWhere.mock.calls).toContainEqual(
    params ? [sql, params] : [sql],
  );
});

it('joins the facility optionally and filters its source and custom columns', async () => {
  const { query } = await run({
    source: ['field:Kho'],
    columns: [`${facilityColumn.id}:false`],
  });
  expect(query.leftJoin).toHaveBeenCalledWith('outreach.facility', 'facility');
  expect(query.andWhere).toHaveBeenCalledWith(
    "NULLIF(TRIM(sourceField.name), '') IN (:...source_field)",
    { source_field: ['Kho'] },
  );
  expect(query.andWhere).toHaveBeenCalledWith(expect.anything());
});
