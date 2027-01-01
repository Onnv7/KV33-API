import { FacilityRecordStatus } from '../../../shared/domain/enums';
import {
  buildOfficerStats,
  officerPeriods,
  officerRange,
} from './overview-officers';

it('uses the Monday to Sunday week and the calendar month of the day', () => {
  const periods = officerPeriods('2027-01-01');
  expect(periods).toEqual({
    day: { from: '2027-01-01', to: '2027-01-01' },
    week: { from: '2026-12-28', to: '2027-01-03' },
    month: { from: '2027-01-01', to: '2027-01-31' },
    range: { from: '2027-01-01', to: '2027-01-01' },
  });
  expect(
    officerRange(
      officerPeriods('2027-01-01', { from: '2026-11-15', to: '2026-12-02' }),
    ),
  ).toEqual({ from: '2026-11-15', to: '2027-01-31' });
  expect(officerRange(periods)).toEqual({
    from: '2026-12-28',
    to: '2027-01-31',
  });
  expect(officerPeriods('2027-02-15').month.to).toBe('2027-02-28');
  expect(officerPeriods('2027-01-03').week.from).toBe('2026-12-28');
});

it('counts managed facilities by status and activity by period', () => {
  const view = buildOfficerStats({
    day: '2027-01-01',
    range: { from: '2026-12-29', to: '2027-01-20' },
    officers: [
      { id: 'one', name: 'Nguyễn Văn An' },
      { id: 'two', name: 'Trần Bình' },
    ],
    managed: [
      { accountId: 'one', status: FacilityRecordStatus.ACTIVE, count: 4 },
      { accountId: 'one', status: FacilityRecordStatus.NEW, count: 2 },
      { accountId: 'one', status: FacilityRecordStatus.ENDED, count: 1 },
    ],
    registered: [
      { accountId: 'one', day: '2027-01-01', count: 2 },
      { accountId: 'one', day: '2026-12-29', count: 3 },
      { accountId: 'one', day: '2027-01-20', count: 5 },
      { accountId: 'two', day: '2027-01-02', count: 1 },
    ],
    penalties: [{ accountId: 'two', day: '2026-12-31', count: 1 }],
  });
  expect(view.officers).toEqual([
    {
      accountId: 'one',
      name: 'Nguyễn Văn An',
      managed: { active: 4, new: 2, ended: 1 },
      registered: { day: 2, week: 5, month: 7, range: 10 },
      penalties: { day: 0, week: 0, month: 0, range: 0 },
    },
    {
      accountId: 'two',
      name: 'Trần Bình',
      managed: { active: 0, new: 0, ended: 0 },
      registered: { day: 0, week: 1, month: 1, range: 1 },
      penalties: { day: 0, week: 1, month: 0, range: 1 },
    },
  ]);
});
