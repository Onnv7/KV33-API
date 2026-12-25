import {
  CoordinatingAgency,
  FacilityStatus,
  InspectionType,
} from '../../../shared/domain/enums';
import { summarizeReports, type ReportGroup } from './report-summary';

const report: ReportGroup = {
  officerId: '1',
  officerName: 'A',
  type: InspectionType.PERIODIC,
  group: 1,
  facilityStatus: FacilityStatus.ACTIVE,
  coordinatingAgency: CoordinatingAgency.CONSTRUCTION,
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
    expect(summarizeReports([], [])).toEqual({
      visits: 0,
      periodic: 0,
      unscheduled: 0,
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
      byAgency: countDefaults(Object.values(CoordinatingAgency)),
    });
  });

  it('merges all groups per officer and counts legacy rows without assigning missing categories', () => {
    const totals = summarizeReports(
      [
        report,
        {
          ...report,
          type: InspectionType.UNSCHEDULED,
          group: 2,
          facilityStatus: FacilityStatus.INACTIVE,
          coordinatingAgency: CoordinatingAgency.AGRICULTURE,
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
          type: null,
          group: null,
          facilityStatus: null,
          coordinatingAgency: null,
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
    );
    expect(totals).toEqual({
      visits: 4,
      periodic: 2,
      unscheduled: 1,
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
      byAgency: {
        ...countDefaults(Object.values(CoordinatingAgency)),
        [CoordinatingAgency.CONSTRUCTION]: 2,
        [CoordinatingAgency.AGRICULTURE]: 1,
      },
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
