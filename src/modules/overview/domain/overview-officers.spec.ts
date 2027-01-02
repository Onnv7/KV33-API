import { FacilityRecordStatus } from '../../../shared/domain/enums';
import { buildOfficerStats, isValidRange } from './overview-officers';

it('accepts ranges up to 367 days with from not after to', () => {
  expect(isValidRange({ from: '2027-01-01', to: '2027-01-01' })).toBe(true);
  expect(isValidRange({ from: '2027-01-01', to: '2028-01-02' })).toBe(true);
  expect(isValidRange({ from: '2027-01-01', to: '2028-01-03' })).toBe(false);
  expect(isValidRange({ from: '2027-01-02', to: '2027-01-01' })).toBe(false);
});

it('counts managed facilities by status and reported activity per officer', () => {
  const view = buildOfficerStats({
    range: { from: '2027-01-01', to: '2027-01-07' },
    batch: { id: 'b', name: 'Đợt 1' },
    officers: [
      { id: 'one', name: 'Nguyễn Văn An' },
      { id: 'two', name: 'Trần Bình' },
    ],
    managed: [
      { accountId: 'one', status: FacilityRecordStatus.ACTIVE, count: 4 },
      { accountId: 'one', status: FacilityRecordStatus.NEW, count: 2 },
      { accountId: 'one', status: FacilityRecordStatus.ENDED, count: 1 },
    ],
    inspected: [
      { accountId: 'one', day: '2027-01-01', count: 2 },
      { accountId: 'one', day: '2027-01-03', count: 3 },
    ],
    penalties: [
      { accountId: 'two', day: '2027-01-02', count: 1, amount: 2_000_000 },
      { accountId: 'two', day: '2027-01-03', count: 1, amount: 500_000 },
    ],
  });
  expect(view).toEqual({
    from: '2027-01-01',
    to: '2027-01-07',
    batch: { id: 'b', name: 'Đợt 1' },
    officers: [
      {
        accountId: 'one',
        name: 'Nguyễn Văn An',
        managed: { active: 4, new: 2, ended: 1 },
        inspected: 5,
        penalties: 0,
        penaltyAmount: 0,
      },
      {
        accountId: 'two',
        name: 'Trần Bình',
        managed: { active: 0, new: 0, ended: 0 },
        inspected: 0,
        penalties: 2,
        penaltyAmount: 2_500_000,
      },
    ],
  });
});
