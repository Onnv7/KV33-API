import { Role, InspectionStatus } from '../../../common/constant/enum.constant';
import { inspectionDay } from '../infrastructure/inspection-clock';
import {
  scheduleStatistics,
  editFailure,
  deleteFailure,
  isLateReport,
  getInspectionStatus,
  resolveInspectedOn,
} from './inspection-schedule';

describe('resolveInspectedOn', () => {
  const today = '2026-12-25';

  it.each([
    [
      'a late report keeps the scheduled day',
      undefined,
      '2026-12-24',
      '2026-12-24',
    ],
    [
      'the officer can give the actual day',
      '2026-12-23',
      '2026-12-24',
      '2026-12-23',
    ],
    ['a report made today is accepted', undefined, today, today],
    ['an unscheduled visit defaults to today', undefined, null, today],
    ['a future schedule cannot be reported', undefined, '2026-12-26', null],
    ['a future visit cannot be reported', '2026-12-26', '2026-12-24', null],
  ])('%s', (_name, requested, scheduled, expected) => {
    expect(resolveInspectedOn(requested, scheduled, today)).toBe(expected);
  });
});

const officer = { id: 'u1', roles: [Role.INSPECTION_OFFICER] };
const admin = { id: 'a', roles: [Role.ADMIN] };
const own = { accountId: 'u1', reported: false, hasPenalty: false };
const done = { ...own, reported: true };
it('limits changes to owners and administrators', () => {
  expect(
    editFailure(own, officer, { day: '2026-12-01', facilityId: 'f2' }),
  ).toBeNull();
  expect(editFailure(own, officer, { accountId: 'u2' })).toBe('forbidden');
  expect(editFailure(own, admin, { accountId: 'u2' })).toBeNull();
  for (const actor of [
    { ...officer, id: 'u2' },
    { ...officer, roles: [Role.LEADER] },
  ]) {
    expect(editFailure(own, actor, { note: 'x' })).toBe('forbidden');
    expect(deleteFailure(own, actor)).toBe('forbidden');
  }
  for (const actor of [admin, officer])
    expect(deleteFailure(own, actor)).toBeNull();
});
it('protects results and penalties', () => {
  expect(editFailure(done, officer, { note: 'x' })).toBe('reported');
  expect(editFailure(done, admin, { day: '2026-12-25' })).toBeNull();
  expect(editFailure(done, admin, { facilityId: 'f2' })).toBe('reported');
  expect(editFailure(done, admin, { accountId: 'u2' })).toBe('reported');
  expect(deleteFailure(done, admin)).toBe('reported');
  expect(deleteFailure({ ...own, hasPenalty: true }, admin)).toBe('reported');
});
it('uses Vietnam days and excludes postponed reports from late counts', () => {
  const scheduledDay = '2026-12-22';
  expect(inspectionDay(new Date('2026-12-22T16:00:00Z'))).toBe(scheduledDay);
  const reportedDay = inspectionDay(new Date('2026-12-22T18:00:00Z'));
  expect(reportedDay).toBe('2026-12-23');
  const day = { scheduledDay, reportedDay, postponed: false };
  expect(isLateReport(day)).toBe(true);
  expect(isLateReport({ ...day, reportedDay: scheduledDay })).toBe(false);
  expect(isLateReport({ ...day, reportedDay: null })).toBe(false);
  expect(isLateReport({ ...day, postponed: true })).toBe(false);
});
it('prioritizes reports then postponement then date', () => {
  const today = '2026-12-23';
  const row = {
    reported: false,
    postponed: false,
    inspectionDay: '2026-12-22',
    rescheduleCount: 3,
  };
  expect(getInspectionStatus(row, today)).toBe(InspectionStatus.OVERDUE);
  expect(getInspectionStatus({ ...row, postponed: true }, today)).toBe(
    InspectionStatus.RESCHEDULED,
  );
  expect(
    getInspectionStatus({ ...row, postponed: true, reported: true }, today),
  ).toBe(InspectionStatus.REPORTED);
});

it('groups overdue and reported schedules by officer and recalculates lateness after an edit', () => {
  const row = {
    accountId: 'u1',
    officerName: 'First',
    reported: true,
    reportedDay: '2027-01-14',
    inspectionDay: '2026-12-15',
    postponed: false,
  };
  const next = {
    ...row,
    accountId: 'u2',
    officerName: 'Second',
    reported: false,
    reportedDay: null,
  };
  const stats = scheduleStatistics(
    [row, next, { ...next, postponed: true }],
    '2027-01-15',
  );
  expect(stats.total).toEqual({
    registered: 3,
    reported: 1,
    overdue: 1,
    rescheduled: 1,
    late: 1,
  });
  expect(stats.officers).toMatchObject([
    { accountId: 'u1', late: 1 },
    { accountId: 'u2', overdue: 1, rescheduled: 1 },
  ]);
  expect(
    scheduleStatistics([{ ...row, inspectionDay: '2027-01-14' }], '2027-01-15')
      .total.late,
  ).toBe(0);
});
