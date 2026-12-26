import { FacilityStatus } from '../../../shared/domain/enums';
import { summarizeReports, type ReportGroup } from './report-summary';

const report: ReportGroup = {
  officerId: '1',
  officerName: 'A',
  group: 1,
  facilityStatus: FacilityStatus.ACTIVE,
  visits: 2,
  late: 1,
  guidelines: 3,
  insuranceRequired: 2,
  insuranceBought: 1,
  insuranceMissing: 1,
};

function countDefaults(keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, 0]));
}

describe('summarizeReports', () => {
  it('returns zero for every enum key and count when there are no rows', () => {
    expect(summarizeReports([], [], [], [], [])).toEqual({
      visits: 0,
      group1: 0,
      group2: 0,
      guidelines: 0,
      insuranceRequired: 0,
      insuranceBought: 0,
      insuranceMissing: 0,
      late: 0,
      postponed: 0,
      pending: 0,
      officers: [],
      byFacilityStatus: countDefaults(Object.values(FacilityStatus)),
      byType: [],
      byAgency: [],
      byDay: [],
    });
  });

  it('merges all groups per officer and counts legacy rows without assigning missing categories', () => {
    const byType = [{ id: 'PERIODIC', name: 'Periodic', visits: 4 }];
    const byAgency = [{ id: 'agency-1', name: 'Agency One', visits: 3 }];
    const byDay = [
      { day: '2026-12-23', visits: 2, late: 1 },
      { day: '2026-12-25', visits: 2, late: 1 },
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
          guidelines: 2,
          insuranceRequired: 0,
          insuranceBought: 0,
          insuranceMissing: 0,
        },
        {
          officerId: '2',
          officerName: 'B',
          group: null,
          facilityStatus: null,
          visits: 1,
          late: 1,
          guidelines: 0,
          insuranceRequired: 0,
          insuranceBought: 0,
          insuranceMissing: 0,
        },
      ],
      [
        { officerId: '3', officerName: 'C', postponed: 2, pending: 1 },
        { officerId: '1', officerName: 'A', postponed: 1, pending: 3 },
      ],
      byType,
      byAgency,
      byDay,
    );
    expect(totals).toEqual({
      visits: 4,
      group1: 2,
      group2: 1,
      guidelines: 5,
      insuranceRequired: 2,
      insuranceBought: 1,
      insuranceMissing: 1,
      late: 2,
      postponed: 3,
      pending: 4,
      byFacilityStatus: {
        ...countDefaults(Object.values(FacilityStatus)),
        [FacilityStatus.ACTIVE]: 2,
        [FacilityStatus.INACTIVE]: 1,
      },
      byType,
      byAgency,
      byDay,
      officers: [
        {
          officerId: '1',
          officerName: 'A',
          visits: 3,
          late: 1,
          guidelines: 5,
          postponed: 1,
          pending: 3,
        },
        {
          officerId: '2',
          officerName: 'B',
          visits: 1,
          late: 1,
          guidelines: 0,
          postponed: 0,
          pending: 0,
        },
        {
          officerId: '3',
          officerName: 'C',
          visits: 0,
          late: 0,
          guidelines: 0,
          postponed: 2,
          pending: 1,
        },
      ],
    });
  });
});
