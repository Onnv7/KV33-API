import type { EntityManager } from 'typeorm';
import { FacilityStatus } from '../../../shared/domain/enums';
import type { TableColumn } from '../../table-column/domain/table-column';
import { queryReportGroups, rawFlag } from './report-queries';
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
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn<unknown, [string, string]>().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([raw]),
  };
}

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
