import { summarizeFacilityStatistics } from './facility-statistics';
import { FacilityRecordStatus } from '../../../shared/domain/enums';

it('preserves total counts and returns dynamic columns without fixed classifications', () => {
  const columns = [
    {
      id: 'column',
      label: 'Choice',
      multiple: true,
      role: 'appendix' as const,
      rows: [{ id: 'none', name: '', count: 2 }],
    },
  ];
  expect(
    summarizeFacilityStatistics({
      totalFacilities: { total: '3' },
      facilityStatusCounts: [
        { facilityRecordStatus: FacilityRecordStatus.NEW, count: '3' },
      ],
      columns,
    }),
  ).toEqual({
    totalFacilities: { total: 3, active: 0, new: 3, ended: 0 },
    columns,
  });
});
