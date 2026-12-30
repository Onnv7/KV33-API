import type { EntityManager } from 'typeorm';
import type { TableColumn } from '../../table-column/domain/table-column';
import {
  visibleColumns,
  withColumnFacets,
} from '../../table-column/infrastructure/column-filters';
import { queryPenalties } from '../../penalty/infrastructure/penalty-queries';
import { queryPending, queryReports } from './report-queries';

jest.mock('../../table-column/infrastructure/column-filters', () => ({
  ...jest.requireActual<
    typeof import('../../table-column/infrastructure/column-filters')
  >('../../table-column/infrastructure/column-filters'),
  visibleColumns: jest.fn(),
  withColumnFacets: jest.fn(),
}));

const column: TableColumn = {
  id: 'owner',
  label: 'Owner',
  role: 'ownerType',
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  type: 'SELECT',
  hidden: false,
  locked: false,
  fields: [],
  required: false,
  rules: {},
  options: [],
};

it.each([
  { kind: 'pending', empty: false },
  { kind: 'report', empty: false },
  { kind: 'penalty', empty: false },
  { kind: 'pending', empty: true },
  { kind: 'report', empty: true },
  { kind: 'penalty', empty: true },
])(
  'returns visible values and safe optional facility fields on $kind rows, empty=$empty',
  async ({ kind, empty }) => {
    jest.mocked(visibleColumns).mockResolvedValue([
      column,
      {
        ...column,
        id: 'status',
        role: 'facilityStatus',
        options: [
          { id: 'ACTIVE', label: 'Current', hidden: false },
          { id: 'INACTIVE', label: 'Recorded', hidden: true },
        ],
      },
      { ...column, id: 'text', type: 'TEXT', role: null },
    ]);
    jest
      .mocked(withColumnFacets)
      .mockImplementation((_manager, _tables, filters) =>
        Promise.resolve({ ...filters, columnFacets: [] }),
      );
    const raw = {
      id: 'inspection',
      inspectionId: 'inspection',
      facilityId: 'facility',
      name: 'Facility',
      address: empty ? '' : 'Address',
      ward: empty ? null : 'Ward',
      pc07RecordCode: empty ? null : 'PC07',
      typeId: 'type',
      typeName: 'Type',
      scheduledOn: '2026-12-01',
      postponed: 0,
      officerId: 'officer',
      officerName: 'Officer',
      facilityStatus: kind === 'pending' ? null : 'INACTIVE',
      facilityValues: JSON.stringify({
        status: 'ACTIVE',
        owner: 'ORGANIZATION',
        text: 'Visible text',
        hidden: 'Hidden value',
        removed: 'Old value',
      }),
      reportedAt: new Date('2026-12-01T00:00:00Z'),
      inspectionReportedAt: new Date('2026-12-01T00:00:00Z'),
      penaltyReportedAt: null,
      updatedAt: new Date('2026-12-01T00:00:00Z'),
      insuranceRequired: null,
      ownerType: 'INDIVIDUAL',
      appendixNames: 'APPENDIX_3',
      facilityGroup: 1,
      inAppendix7: 1,
      field: empty ? null : 'Field',
      industry: empty ? null : 'Industry',
      customValues: null,
    };
    const query = {
      expressionMap: { joinAttributes: [] },
      innerJoin: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(1),
      getRawMany: jest.fn().mockResolvedValue([
        {
          ...raw,
          ...(kind === 'penalty' ? { penaltyReportedAt: raw.reportedAt } : {}),
        },
      ]),
    };
    const manager = {
      createQueryBuilder: () => query,
    } as unknown as EntityManager;
    const filters = { page: 1, pageSize: 10 };
    const page =
      kind === 'pending'
        ? await queryPending(manager, filters, '2026-12-02')
        : kind === 'report'
          ? await queryReports(manager, filters)
          : await queryPenalties(manager, filters);
    expect(page.items[0].facilityValues).toEqual({
      name: null,
      pc07Code: null,
      commandCenterCode: null,
      streetName: null,
      neighborhood: null,
      ward: null,
      field: null,
      industry: null,
      managementOfficer: null,
      status: 'ACTIVE',
      owner: 'ORGANIZATION',
      text: 'Visible text',
    });
    expect(page.items[0].facility).not.toHaveProperty('ownerType');
    expect(page.items[0].facility).not.toHaveProperty('appendices');
    expect(page.items[0].facility).not.toHaveProperty('group');
    expect(page.items[0].facility).not.toHaveProperty('inAppendix7');
    expect(page.items[0].facility).toMatchObject({
      address: raw.address,
      ward: raw.ward,
      pc07RecordCode: raw.pc07RecordCode,
    });
    expect(query.addSelect).toHaveBeenCalledWith(
      "CONCAT_WS(', ', NULLIF(TRIM(facility.streetName), ''), NULLIF(TRIM(facility.neighborhood), ''), NULLIF(TRIM(facility.ward), ''))",
      'address',
    );
    if (kind === 'penalty') {
      expect(page.items[0].facility).not.toHaveProperty('status');
      expect(page.items[0].facility).toMatchObject({
        field: raw.field,
        industry: raw.industry,
      });
      expect(query.leftJoin).toHaveBeenCalledWith(
        'facility.industry',
        'facetIndustry',
      );
    } else {
      expect(page.items[0]).toHaveProperty(
        'facilityStatus',
        kind === 'pending' ? null : { id: 'INACTIVE', label: 'Recorded' },
      );
    }
    expect(JSON.stringify(query.addSelect.mock.calls)).not.toMatch(
      /facility\.ownerType|facility_appendix|appendixGroup|facility\.facilityStatus/,
    );
    expect(visibleColumns).toHaveBeenCalledWith(manager, 'facility');
  },
);
