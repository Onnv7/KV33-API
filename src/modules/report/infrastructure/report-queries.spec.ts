import { Brackets, type EntityManager, type SelectQueryBuilder } from 'typeorm';
import { FacilityStatus } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';
import {
  filterPendingStatus,
  filterReportFlags,
  queryPending,
  queryReportGroups,
  rawFlag,
} from './report-queries';
import type { InspectionEntity } from '../../../database/entities/inspection.entity';
import {
  findSumColumns,
  selectColumnFacets,
  withColumnFacets,
} from './column-facets';
import { selectFacets } from './facets';

jest.mock('./column-facets', () => ({
  ...jest.requireActual<typeof import('./column-facets')>('./column-facets'),
  findSumColumns: jest.fn(),
  withColumnFacets: jest.fn(),
  selectColumnFacets: jest.fn(),
}));

jest.mock('./facets', () => ({
  ...jest.requireActual<typeof import('./facets')>('./facets'),
  selectFacets: jest.fn(),
}));

const column: TableColumn = {
  id: 'insurance-id',
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  linkedRole: null,
  role: 'insurance',
  label: 'Đã mua bảo hiểm',
  type: 'BOOLEAN',
  required: false,
  options: [],
  rules: {},
  hidden: false,
  locked: false,
  fields: [],
};
const numericColumn: TableColumn = {
  ...column,
  id: 'numeric-id',
  label: 'Số hướng dẫn',
  type: 'INTEGER',
  role: null,
};
const range = { from: '2026-12-01', to: '2026-12-26' };
const raw = {
  officerId: 'officer',
  officerName: 'Officer',

  facilityStatus: FacilityStatus.ACTIVE,
  visits: '3',
  facilities: '2',
  late: '1',
  insuranceRequired: '2',
  insuranceBought: '1',
  insuranceMissing: '1',
  sum0: '7',
  postponed: '0',
  pending: '0',
  day: '2026-12-26',
  id: 'type',
};

function builder() {
  return {
    expressionMap: { joinAttributes: [] },
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn<unknown, [string, string]>().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(3),
    getMany: jest.fn().mockResolvedValue([]),
    offset: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([raw]),
  };
}

function pendingManager(query: ReturnType<typeof builder>) {
  return {
    createQueryBuilder: () => query,
    getRepository: () => ({ createQueryBuilder: builder }),
  } as unknown as EntityManager;
}

it.each([
  ['pending', 'i.reportedAt IS NULL AND DATE(schedule.latest) <= :today'],
  ['postponed', 'i.postponedAt IS NOT NULL'],
] as const)(
  'pages %s schedules using the summary range and facets',
  async (state, predicate) => {
    const filters = {
      ...range,
      page: 2,
      pageSize: 2,
      officerId: ['officer'],
      ward: ['none'],
      columns: ['insurance-id:true'],
      state,
    };
    jest.mocked(withColumnFacets).mockResolvedValue({
      ...filters,
      columnFacets: [{ table: 'report', column }],
    });
    const query = builder();
    const manager = pendingManager(query);
    const today = '2026-12-25';

    const result = await queryPending(manager, filters, today);

    expect(withColumnFacets).toHaveBeenCalledWith(
      manager,
      ['report', 'facility'],
      filters,
    );
    expect(query.andWhere.mock.calls).toEqual(
      expect.arrayContaining([
        ['officer.id IN (:...officerId)', { officerId: ['officer'] }],
        ["NULLIF(TRIM(facility.ward), '') IS NULL"],
        [expect.any(Brackets)],
        ['DATE(schedule.latest) >= :from', { from: range.from }],
        ['DATE(schedule.latest) <= :to', { to: range.to }],
        state === 'pending' ? [predicate, { today }] : [predicate],
      ]),
    );
    expect(
      query.andWhere.mock.calls.map(([sql]: [unknown]) => sql),
    ).not.toContain(
      state === 'pending'
        ? 'i.postponedAt IS NOT NULL'
        : 'i.reportedAt IS NULL AND DATE(schedule.latest) <= :today',
    );
    expect(query.orderBy).toHaveBeenCalledWith('DATE(schedule.latest)', 'ASC');
    expect(query.addOrderBy).toHaveBeenCalledWith('i.id', 'ASC');
    expect(query.getCount).toHaveBeenCalledTimes(1);
    expect(query.offset).toHaveBeenCalledWith(2);
    expect(query.limit).toHaveBeenCalledWith(2);
    expect(result.totalItems).toBe(3);
  },
);

it('keeps the unbounded due and unreported query when no range or state is supplied', async () => {
  const filters = { page: 1, pageSize: 10, keyword: 'station' };
  jest.mocked(withColumnFacets).mockResolvedValue({
    ...filters,
    columnFacets: [],
  });
  const query = builder();
  const manager = pendingManager(query);

  await queryPending(manager, filters, '2026-12-25');

  expect(query.andWhere).toHaveBeenCalledTimes(2);
  expect(query.andWhere).toHaveBeenCalledWith(
    expect.stringContaining('LOCATE(:keyword, facility.name)'),
    { keyword: 'station' },
  );
  expect(query.andWhere).toHaveBeenCalledWith(
    'i.reportedAt IS NULL AND DATE(schedule.latest) <= :today',
    { today: '2026-12-25' },
  );
});

function flagQuery() {
  const query = builder();
  return {
    query,
    typed: query as unknown as SelectQueryBuilder<InspectionEntity>,
  };
}

it.each([
  [['postponed'], ['(i.postponedAt IS NOT NULL)']],
  [['overdue'], ['(i.postponedAt IS NULL AND DATE(schedule.latest) < :today)']],
  [['today'], ['(i.postponedAt IS NULL AND DATE(schedule.latest) = :today)']],
  [
    ['postponed', 'today', 'today'],
    [
      '(i.postponedAt IS NOT NULL)',
      '(i.postponedAt IS NULL AND DATE(schedule.latest) = :today)',
    ],
  ],
] as const)('filters pending status %j with OR', (statuses, parts) => {
  const { query, typed } = flagQuery();
  filterPendingStatus(typed, statuses, '2026-12-25');
  expect(query.andWhere).toHaveBeenCalledWith(`(${parts.join(' OR ')})`, {
    today: '2026-12-25',
  });
});

it('leaves pending status unfiltered when nothing is chosen', () => {
  const { query, typed } = flagQuery();
  filterPendingStatus(typed, [], '2026-12-25');
  filterPendingStatus(typed, undefined, '2026-12-25');
  expect(query.andWhere).not.toHaveBeenCalled();
});

it('passes pending status from queryPending', async () => {
  const filters = {
    page: 1,
    pageSize: 10,
    pendingStatus: ['overdue' as const],
  };
  jest.mocked(withColumnFacets).mockResolvedValue({
    ...filters,
    columnFacets: [],
  });
  const query = builder();
  await queryPending(pendingManager(query), filters, '2026-12-25');
  expect(query.andWhere).toHaveBeenCalledWith(
    '((i.postponedAt IS NULL AND DATE(schedule.latest) < :today))',
    { today: '2026-12-25' },
  );
});

it.each([
  [['true'], '(i.penalty_id IS NOT NULL)'],
  [['false'], 'NOT (i.penalty_id IS NOT NULL)'],
] as const)('filters penalty %j', (penalty, sql) => {
  const { query, typed } = flagQuery();
  filterReportFlags(typed, { penalty: [...penalty] });
  expect(query.andWhere).toHaveBeenCalledWith(sql);
});

it.each([
  [['true'], '(i.postponedAt IS NOT NULL)'],
  [['false'], 'NOT (i.postponedAt IS NOT NULL)'],
] as const)('filters postponed %j', (postponed, sql) => {
  const { query, typed } = flagQuery();
  filterReportFlags(typed, { postponed: [...postponed] });
  expect(query.andWhere).toHaveBeenCalledWith(sql);
});

it('ignores yes/no filters when both answers are chosen', () => {
  const { query, typed } = flagQuery();
  filterReportFlags(typed, {
    penalty: ['true', 'false'],
    postponed: ['false', 'true'],
  });
  expect(query.andWhere).not.toHaveBeenCalled();
});

it.each([
  [
    ['ACTIVE'],
    "NULLIF(TRIM(i.facilityStatus), '') IN (:...facilityStatus)",
    { facilityStatus: ['ACTIVE'] },
  ],
  [['none'], "NULLIF(TRIM(i.facilityStatus), '') IS NULL", undefined],
  [
    ['none', 'ACTIVE', 'CLOSED'],
    "(NULLIF(TRIM(i.facilityStatus), '') IS NULL OR NULLIF(TRIM(i.facilityStatus), '') IN (:...facilityStatus))",
    { facilityStatus: ['ACTIVE', 'CLOSED'] },
  ],
] as const)('filters facility status %j', (facilityStatus, sql, params) => {
  const { query, typed } = flagQuery();
  filterReportFlags(typed, { facilityStatus: [...facilityStatus] });
  expect(query.andWhere.mock.calls).toContainEqual(
    params ? [sql, params] : [sql],
  );
});

beforeEach(() => {
  jest.mocked(findSumColumns).mockResolvedValue([numericColumn]);
  jest.mocked(selectFacets).mockResolvedValue({
    field: [],
    industry: [],
    ward: [],
    type: [],
    officer: [],
  });
  jest.mocked(selectColumnFacets).mockResolvedValue([]);
  jest.clearAllMocks();
});

it.each([
  { table: 'report' as const, insurance: column, available: true },
  {
    table: 'report' as const,
    insurance: { ...column, role: null },
    available: false,
  },
  {
    table: 'report' as const,
    insurance: { ...column, type: 'TEXT' as const },
    available: false,
  },
  { table: 'facility' as const, insurance: column, available: false },
  { table: 'report' as const, insurance: null, available: false },
])(
  'uses insurance only for a report BOOLEAN with its role: %j',
  async ({ table, insurance, available }) => {
    jest.mocked(withColumnFacets).mockResolvedValue({
      ...range,
      columnFacets: insurance ? [{ table, column: insurance }] : [],
    });
    const queries: ReturnType<typeof builder>[] = [];
    const manager = {
      createQueryBuilder: () => {
        const query = builder();
        queries.push(query);
        return query;
      },
      findBy: jest.fn().mockResolvedValue([{ id: 'type', name: 'Type' }]),
    } as unknown as EntityManager;
    const result = await queryReportGroups(manager, range, '2026-12-26');
    expect(result.insuranceAvailable).toBe(available);
    expect(result.reports[0].insurance).toEqual(
      available ? { required: 2, bought: 1, missing: 1 } : null,
    );
    expect(result.sumColumns).toEqual([
      { id: numericColumn.id, label: numericColumn.label, type: 'INTEGER' },
    ]);
    expect(result.reports[0].sums).toEqual({ 'numeric-id': 7 });
    expect(result.days[0].sums).toEqual({ 'numeric-id': 7 });
    expect(jest.mocked(selectFacets).mock.calls[0][2](raw)).toEqual({
      visits: 3,
      facilities: 2,
      sums: { 'numeric-id': 7 },
    });
    expect(jest.mocked(selectColumnFacets).mock.calls[0][3](raw)).toEqual({
      visits: 3,
      facilities: 2,
      sums: { 'numeric-id': 7 },
    });
    const selections = queries.flatMap((query) => query.addSelect.mock.calls);
    const sql = JSON.stringify(selections);
    expect(sql).not.toMatch(/hasInsurance|guidelineCount|coordinatingAgencies/);
    expect(sql.includes('i.insuranceRequired')).toBe(available);
    if (available) {
      expect(sql).toContain('insurance-id');
      expect(sql).toContain('JSON_EXTRACT(i.customValues');
      expect(sql).toContain("'false') <> 'true'");
    }
  },
);

it.each([
  { table: 'facility' as const, type: 'SELECT' as const, available: true },
  { table: 'facility' as const, type: 'TEXT' as const, available: false },
  { table: 'report' as const, type: 'SELECT' as const, available: false },
])(
  'uses only the facility SELECT role for recorded status summary labels: %j',
  async ({ table, type, available }) => {
    const statusColumn: TableColumn = {
      ...column,
      id: 'status',
      role: 'facilityStatus',
      type,
      options: [{ id: 'ACTIVE', label: 'Renamed', hidden: false }],
    };
    jest.mocked(withColumnFacets).mockResolvedValue({
      ...range,
      columnFacets: [{ table, column: statusColumn }],
    });
    const query = builder();
    const manager = {
      createQueryBuilder: () => query,
      findBy: jest.fn().mockResolvedValue([]),
    } as unknown as EntityManager;
    const result = await queryReportGroups(manager, range, '2026-12-26');
    expect(result.facilityStatusColumn).toEqual(
      available ? statusColumn : null,
    );
    expect(query.addSelect).toHaveBeenCalledWith(
      'i.facilityStatus',
      'facilityStatus',
    );
    expect(JSON.stringify(query.addSelect.mock.calls)).not.toContain(
      'facility.facilityStatus',
    );
  },
);

it.each([
  ['0', false],
  ['1', true],
  [0, false],
  [1, true],
  [null, false],
])('reads the raw SQL flag %j as %j', (value, expected) => {
  expect(rawFlag(value)).toBe(expected);
});
