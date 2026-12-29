import { Brackets, DataSource, getMetadataArgsStorage } from 'typeorm';
import { FacilityRecordStatus } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';
import { countColumn } from '../../table-column/infrastructure/column-counts';
import { withColumnFacets } from '../../table-column/infrastructure/column-filters';
import { FacilityRepository } from './facility.repository';

jest.mock('../../table-column/infrastructure/column-counts', () => ({
  countColumn: jest.fn(),
}));
jest.mock('../../table-column/infrastructure/column-filters', () => ({
  ...jest.requireActual<
    typeof import('../../table-column/infrastructure/column-filters')
  >('../../table-column/infrastructure/column-filters'),
  withColumnFacets: jest.fn(),
}));

const column: TableColumn = {
  id: 'column',
  label: 'Choice',
  role: 'appendix',
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  type: 'MULTI_DROPLIST',
  hidden: false,
  locked: false,
  fields: [],
  required: true,
  rules: {},
  options: [],
};

function repository() {
  const queries: ReturnType<typeof builder>[] = [];
  function builder() {
    return {
      innerJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      setParameter: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getRawOne: jest.fn().mockResolvedValue({ total: '3' }),
      getRawMany: jest
        .fn()
        .mockResolvedValue([
          { facilityRecordStatus: FacilityRecordStatus.NEW, count: '3' },
        ]),
    };
  }
  const store = new FacilityRepository(
    { createEntityManager: () => ({}) } as unknown as DataSource,
    {} as never,
  );
  jest.spyOn(store, 'createQueryBuilder').mockImplementation(() => {
    const query = builder();
    queries.push(query);
    return query as never;
  });
  return { store, queries };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(withColumnFacets)
    .mockImplementation((_manager, _tables, filters) =>
      Promise.resolve({
        ...filters,
        columnFacets: [
          { table: 'facility', column },
          { table: 'facility', column: { ...column, id: 'second' } },
        ],
      }),
    );
});

it.each([undefined, 'account'])(
  'keeps batch and account scope for every statistics column: %s',
  async (accountId) => {
    const statistics = {
      id: 'column',
      label: 'Choice',
      multiple: true,
      role: 'appendix' as const,
      rows: [{ id: 'none', name: '', count: 3 }],
    };
    jest.mocked(countColumn).mockResolvedValue(statistics);
    const { store } = repository();
    const result = await store.getStatisticsRaw('batch', accountId);
    expect(result).toEqual({
      totalFacilities: { total: '3' },
      facilityStatusCounts: [
        { facilityRecordStatus: FacilityRecordStatus.NEW, count: '3' },
      ],
      columns: [statistics, statistics],
    });
    expect(
      jest.mocked(countColumn).mock.calls.map(([, column]) => column.id),
    ).toEqual(['column', 'second']);
    for (const [query] of jest.mocked(countColumn).mock.calls) {
      const mock = query as unknown as {
        where: jest.Mock;
        andWhere: jest.Mock;
      };
      expect(mock.where).toHaveBeenCalledWith(
        'facility.isDeleted = :isDeleted',
        { isDeleted: false },
      );
      expect(mock.andWhere).toHaveBeenCalledWith('batch.id = :batchId', {
        batchId: 'batch',
      });
      if (accountId)
        expect(mock.andWhere).toHaveBeenCalledWith('account.id = :accountId', {
          accountId,
        });
    }
  },
);

it.each([
  ['name', 'facility.name'],
  ['pc07RecordCode', 'facility.pc07RecordCode'],
  ['commandCenterCode', 'commandCenter.code'],
  ['ward', 'facility.ward'],
  ['streetName', 'facility.streetName'],
  ['neighborhood', 'facility.neighborhood'],
  [
    'managementOfficer',
    "COALESCE(NULLIF(TRIM(CONCAT_WS(' ', historyAccountProfile.firstName, historyAccountProfile.lastName)), ''), historyAccount.username)",
  ],
  ['status', 'managementHistory.facilityRecordStatus'],
  ['field', 'field.name'],
  ['industry', 'industry.name'],
  ['createdAt', 'facility.createdAt'],
] as const)('sorts %s by %s, then facility id', async (sortBy, expression) => {
  const { store, queries } = repository();
  await store.findAllWithFilters({
    batchId: 'batch',
    page: 1,
    pageSize: 10,
    sortBy,
    sortDir: 'desc',
  });
  expect(queries[0].orderBy).toHaveBeenCalledWith(expression, 'DESC');
  expect(queries[0].addOrderBy).toHaveBeenCalledWith('facility.id', 'ASC');
});

it('keeps the default order when only a direction is provided', async () => {
  const { store, queries } = repository();
  await store.findAllWithFilters({
    batchId: 'batch',
    page: 1,
    pageSize: 10,
    sortDir: 'asc',
  });
  expect(queries[0].orderBy).toHaveBeenCalledWith('facility.createdAt', 'DESC');
  expect(queries[0].addOrderBy).toHaveBeenCalledWith('facility.id', 'ASC');
});

it('projects the custom sort value into the MySQL pagination query', async () => {
  class FacilityDataSource extends DataSource {
    loadMetadata() {
      return this.buildMetadatas();
    }
  }
  const dataSource = new FacilityDataSource({
    type: 'mysql',
    database: 'facilities',
    entities: getMetadataArgsStorage().tables.map(({ target }) => target),
  });
  await dataSource.loadMetadata();
  const runner = dataSource.createQueryRunner();
  const query = jest.spyOn(runner, 'query').mockResolvedValue({ records: [] });
  jest.spyOn(dataSource, 'createQueryRunner').mockReturnValue(runner);
  const store = new FacilityRepository(dataSource, {} as never);

  await store.findAllWithFilters({
    batchId: 'batch',
    page: 2,
    pageSize: 10,
    sortBy: 'column:553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9',
    sortDir: 'desc',
  });

  const [sql, parameters] = query.mock.calls[0];
  expect(sql).toContain('SELECT DISTINCT');
  expect(sql).toContain('JSON_EXTRACT(`facility`.`custom_values`, ?)');
  expect(sql).toContain(
    'ORDER BY `distinctAlias`.`facility_sort_value` DESC, `distinctAlias`.`facility_id` ASC',
  );
  expect(sql).toContain('LIMIT 10 OFFSET 10');
  expect(parameters).toContain('$."553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9"');
});

it.each([0, 10])(
  'sorts stored custom values with page size %i',
  async (pageSize) => {
    const { store, queries } = repository();
    await store.findAllByAccount({
      batchId: 'batch',
      accountId: 'account',
      page: 2,
      pageSize,
      sortBy: 'column:553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9',
    });
    const [query] = queries;
    expect(query.addSelect).toHaveBeenCalledWith(
      expect.stringMatching(
        /CASE WHEN JSON_TYPE\(JSON_EXTRACT\(facility\.customValues, :facilitySortPath\)\) = 'ARRAY'\s+THEN CAST\(JSON_QUOTE\(JSON_UNQUOTE\(.+\)\) AS JSON\)\s+ELSE JSON_EXTRACT\(facility\.customValues, :facilitySortPath\) END/,
      ),
      'facility_sort_value',
    );
    expect(query.setParameter).toHaveBeenCalledWith(
      'facilitySortPath',
      '$."553aa4d8-d8d2-45f2-af5c-a4fdcfad32d9"',
    );
    expect(query.orderBy).toHaveBeenCalledWith('facility_sort_value', 'ASC');
    expect(query.addOrderBy).toHaveBeenCalledWith('facility.id', 'ASC');
    if (pageSize === 0) {
      expect(query.skip).not.toHaveBeenCalled();
      expect(query.take).not.toHaveBeenCalled();
    } else {
      expect(query.skip).toHaveBeenCalledWith(10);
      expect(query.take).toHaveBeenCalledWith(10);
    }
  },
);

it.each([
  [undefined, 5],
  ['account', 5],
  [undefined, 0],
  ['account', 0],
] as const)(
  'uses the shared custom filters for account %s with page size %i',
  async (accountId: string | undefined, pageSize: number) => {
    const { store, queries } = repository();
    const options = {
      batchId: 'batch',
      page: 2,
      pageSize,
      filters: { columns: ['column:APPENDIX_3'] },
    };
    if (accountId) await store.findAllByAccount({ ...options, accountId });
    else await store.findAllWithFilters(options);
    expect(withColumnFacets).toHaveBeenCalledWith(
      store.manager,
      ['facility'],
      options.filters,
    );
    const orWhere = jest.fn();
    for (const [where] of queries[0].andWhere.mock.calls as [unknown][]) {
      if (where instanceof Brackets) where.whereFactory({ orWhere } as never);
    }
    expect(orWhere).toHaveBeenCalledWith(
      expect.stringContaining('JSON_CONTAINS(facility.customValues'),
      { columnFilter0: 'APPENDIX_3' },
    );
    expect(queries[0].orderBy).toHaveBeenCalledWith(
      'facility.createdAt',
      'DESC',
    );
    expect(queries[0].addOrderBy).toHaveBeenCalledWith('facility.id', 'ASC');
    if (pageSize === 0) {
      expect(queries[0].skip).not.toHaveBeenCalled();
      expect(queries[0].take).not.toHaveBeenCalled();
    } else {
      expect(queries[0].skip).toHaveBeenCalledWith(5);
      expect(queries[0].take).toHaveBeenCalledWith(5);
    }
    expect(
      JSON.stringify(queries[0].leftJoinAndSelect.mock.calls),
    ).not.toContain('facilityAppendixList');
  },
);

function bracketCalls(andWhere: jest.Mock) {
  const where = jest.fn().mockReturnThis();
  const orWhere = jest.fn().mockReturnThis();
  for (const [condition] of andWhere.mock.calls as [unknown][]) {
    if (condition instanceof Brackets)
      condition.whereFactory({ where, orWhere } as never);
  }
  return { where, orWhere };
}

it.each([
  [['Phường 1', 'Phường 2'], true, false],
  [['none'], false, true],
  [['Phường 1', 'none'], true, true],
])(
  'filters ward %j',
  async (ward: string[], matchesValues: boolean, matchesEmpty: boolean) => {
    const { store, queries } = repository();
    await store.findAllWithFilters({
      batchId: 'batch',
      page: 1,
      pageSize: 10,
      filters: { ward },
    });
    const { where, orWhere } = bracketCalls(queries[0].andWhere);
    const wards = ward.filter((value) => value !== 'none');
    if (matchesValues)
      expect(where).toHaveBeenCalledWith('facility.ward IN (:...wards)', {
        wards,
      });
    else expect(where).not.toHaveBeenCalled();
    if (matchesEmpty)
      expect(orWhere).toHaveBeenCalledWith(
        "(facility.ward IS NULL OR facility.ward = '')",
      );
    else expect(orWhere).not.toHaveBeenCalled();
  },
);

it.each([
  [['account-1', 'account-2'], true, false],
  [['none'], false, true],
  [['account-1', 'none'], true, true],
])(
  'filters management officer %j on the batch history',
  async (officer: string[], matchesValues: boolean, matchesEmpty: boolean) => {
    const { store, queries } = repository();
    await store.findAllWithFilters({
      batchId: 'batch',
      page: 1,
      pageSize: 10,
      filters: { officer },
    });
    expect(queries[0].andWhere).toHaveBeenCalledWith('batch.id = :batchId', {
      batchId: 'batch',
    });
    const { where, orWhere } = bracketCalls(queries[0].andWhere);
    const officerIds = officer.filter((value) => value !== 'none');
    if (matchesValues)
      expect(where).toHaveBeenCalledWith(
        'historyAccount.id IN (:...officerIds)',
        { officerIds },
      );
    else expect(where).not.toHaveBeenCalled();
    if (matchesEmpty)
      expect(orWhere).toHaveBeenCalledWith('historyAccount.id IS NULL');
    else expect(orWhere).not.toHaveBeenCalled();
  },
);

it('skips ward and officer conditions when the filters are empty', async () => {
  const { store, queries } = repository();
  await store.findAllWithFilters({
    batchId: 'batch',
    page: 1,
    pageSize: 10,
    filters: { ward: [], officer: [] },
  });
  const { where, orWhere } = bracketCalls(queries[0].andWhere);
  expect(JSON.stringify([where.mock.calls, orWhere.mock.calls])).not.toMatch(
    /facility\.ward|historyAccount/,
  );
});
