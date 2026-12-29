import type { TableColumn } from '../../table-column/domain/table-column';
import { FacilityStatus } from '../../../shared/domain/enums';
import { summarizeReports, type ReportGroup } from './report-summary';

const report: ReportGroup = {
  officerId: '1',
  officerName: 'A',

  facilityStatus: FacilityStatus.ACTIVE,
  visits: 2,
  late: 1,
  sums: { guidelines: 3 },
  insurance: { required: 2, bought: 1, missing: 1 },
};

const sumColumns = [
  { id: 'guidelines', label: 'Số hướng dẫn', type: 'INTEGER' as const },
];

const statusColumn: TableColumn = {
  id: 'status',
  role: 'facilityStatus',
  linkedRole: null,
  builtin: false,
  sourceKey: null,
  color: null,
  groupId: null,
  label: 'Trạng thái cơ sở',
  type: 'SELECT',
  required: true,
  hidden: false,
  locked: false,
  fields: [],
  rules: {},
  options: Object.values(FacilityStatus).map((id) => ({
    id,
    label: id,
    hidden: false,
  })),
};

describe('summarizeReports', () => {
  it('returns zero for every enum key and count when there are no rows', () => {
    expect(summarizeReports([], [], [], [], [], true)).toEqual({
      visits: 0,

      sums: {},
      sumColumns: [],
      insurance: { required: 0, bought: 0, missing: 0 },
      late: 0,
      postponed: 0,
      pending: 0,
      officers: [],
      facilityStatuses: [],
      byType: [],
      byDay: [],
    });
  });

  it('returns null insurance when the visible insurance BOOLEAN column does not exist', () => {
    const totals = summarizeReports(
      [{ ...report, insurance: null }],
      [],
      [],
      [],
      sumColumns,
      false,
    );
    expect(totals.insurance).toBeNull();
    expect(totals.sums).toEqual({ guidelines: 3 });
    expect(totals).not.toHaveProperty('insuranceRequired');
    expect(totals).not.toHaveProperty('insuranceBought');
    expect(totals).not.toHaveProperty('insuranceMissing');
    expect(totals).not.toHaveProperty('guidelines');
    expect(totals).not.toHaveProperty('byAgency');
  });

  it('merges all groups per officer and counts legacy rows without assigning missing categories', () => {
    const byType = [{ id: 'PERIODIC', name: 'Periodic', visits: 4 }];
    const byDay = [
      { day: '2026-12-23', visits: 2, late: 1, sums: { guidelines: 3 } },
      { day: '2026-12-25', visits: 2, late: 1, sums: { guidelines: 2 } },
    ];
    const totals = summarizeReports(
      [
        report,
        {
          ...report,

          facilityStatus: FacilityStatus.INACTIVE,
          visits: 1,
          late: 0,
          sums: { guidelines: 2 },
          insurance: { required: 0, bought: 0, missing: 0 },
        },
        {
          officerId: '2',
          officerName: 'B',

          facilityStatus: null,
          visits: 1,
          late: 1,
          sums: { guidelines: 0 },
          insurance: { required: 0, bought: 0, missing: 0 },
        },
      ],
      [
        { officerId: '3', officerName: 'C', postponed: 2, pending: 1 },
        { officerId: '1', officerName: 'A', postponed: 1, pending: 3 },
      ],
      byType,
      byDay,
      sumColumns,
      true,
      statusColumn,
    );
    expect(totals).toEqual({
      visits: 4,

      sums: { guidelines: 5 },
      sumColumns,
      insurance: { required: 2, bought: 1, missing: 1 },
      late: 2,
      postponed: 3,
      pending: 4,
      facilityStatuses: [
        { id: 'ACTIVE', label: 'ACTIVE', count: 2 },
        {
          id: 'TEMPORARILY_SUSPENDED',
          label: 'TEMPORARILY_SUSPENDED',
          count: 0,
        },
        { id: 'INACTIVE', label: 'INACTIVE', count: 1 },
        { id: 'DISSOLVED', label: 'DISSOLVED', count: 0 },
        { id: 'none', label: 'Chưa có', count: 1 },
      ],
      byType,
      byDay,
      officers: [
        {
          officerId: '1',
          officerName: 'A',
          visits: 3,
          late: 1,
          sums: { guidelines: 5 },
          postponed: 1,
          pending: 3,
        },
        {
          officerId: '2',
          officerName: 'B',
          visits: 1,
          late: 1,
          sums: { guidelines: 0 },
          postponed: 0,
          pending: 0,
        },
        {
          officerId: '3',
          officerName: 'C',
          visits: 0,
          late: 0,
          sums: { guidelines: 0 },
          postponed: 2,
          pending: 1,
        },
      ],
    });
  });
});

it('uses admin option order and current labels, includes hidden choices only when used, and counts missing choices as none', () => {
  const column = {
    ...statusColumn,
    options: [
      { id: 'new', label: 'Mới', hidden: false },
      { id: 'INACTIVE', label: 'Đã ngưng', hidden: true },
      { id: 'unused', label: 'Ẩn', hidden: true },
      { id: 'ACTIVE', label: 'Hoạt động', hidden: false },
    ],
  };
  const reports = [
    report,
    { ...report, facilityStatus: 'INACTIVE', visits: 1 },
    { ...report, facilityStatus: null, visits: 3 },
    { ...report, facilityStatus: 'removed', visits: 4 },
  ];
  expect(
    summarizeReports(reports, [], [], [], [], false, column).facilityStatuses,
  ).toEqual([
    { id: 'new', label: 'Mới', count: 0 },
    { id: 'INACTIVE', label: 'Đã ngưng', count: 1 },
    { id: 'ACTIVE', label: 'Hoạt động', count: 2 },
    { id: 'none', label: 'Chưa có', count: 7 },
  ]);
  expect(
    summarizeReports(reports, [], [], [], [], false, null).facilityStatuses,
  ).toEqual([]);
  expect(
    summarizeReports([], [], [], [], [], false, column).facilityStatuses,
  ).toEqual([
    { id: 'new', label: 'Mới', count: 0 },
    { id: 'ACTIVE', label: 'Hoạt động', count: 0 },
  ]);
});
