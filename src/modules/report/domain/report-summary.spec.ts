import { FacilityStatus } from '../../../shared/domain/enums';
import { summarizeReports, type ReportGroup } from './report-summary';

const report: ReportGroup = {
  officerId: '1',
  officerName: 'A',
  group: 1,
  facilityStatus: FacilityStatus.ACTIVE,
  visits: 2,
  late: 1,
  sums: { guidelines: 3 },
  insurance: { required: 2, bought: 1, missing: 1 },
};

const sumColumns = [
  { id: 'guidelines', label: 'Số hướng dẫn', type: 'INTEGER' as const },
];

function countDefaults(keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, 0]));
}

describe('summarizeReports', () => {
  it('returns zero for every enum key and count when there are no rows', () => {
    expect(summarizeReports([], [], [], [], [], true)).toEqual({
      visits: 0,
      group1: 0,
      group2: 0,
      sums: {},
      sumColumns: [],
      insurance: { required: 0, bought: 0, missing: 0 },
      late: 0,
      postponed: 0,
      pending: 0,
      officers: [],
      byFacilityStatus: countDefaults(Object.values(FacilityStatus)),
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
          group: 2,
          facilityStatus: FacilityStatus.INACTIVE,
          visits: 1,
          late: 0,
          sums: { guidelines: 2 },
          insurance: { required: 0, bought: 0, missing: 0 },
        },
        {
          officerId: '2',
          officerName: 'B',
          group: null,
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
    );
    expect(totals).toEqual({
      visits: 4,
      group1: 2,
      group2: 1,
      sums: { guidelines: 5 },
      sumColumns,
      insurance: { required: 2, bought: 1, missing: 1 },
      late: 2,
      postponed: 3,
      pending: 4,
      byFacilityStatus: {
        ...countDefaults(Object.values(FacilityStatus)),
        [FacilityStatus.ACTIVE]: 2,
        [FacilityStatus.INACTIVE]: 1,
      },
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
