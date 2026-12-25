import { Role } from '../../../shared/domain/enums';
import {
  deleteFailure,
  isValidVisitDay,
  postponeFailure,
  saveFailure,
} from './report-rules';

const today = '2026-12-25';
const officer = { id: 'u1', role: Role.INSPECTION_OFFICER };
const other = { id: 'u2', role: Role.INSPECTION_OFFICER };
const leader = { id: 'u1', role: Role.LEADER };
const admin = { id: 'admin', role: Role.ADMIN };
const open = { today, isOpen: true };
const closed = { today, isOpen: false };
const pending = {
  accountId: 'u1',
  scheduledDay: '2026-12-22',
  reportedDay: null,
  hasPenalty: false,
};
const sentToday = { ...pending, reportedDay: today };
const sentEarlier = { ...pending, reportedDay: '2026-12-24' };
const future = { ...pending, scheduledDay: '2026-12-26' };

describe('saveFailure', () => {
  it.each([
    ['an own overdue schedule', officer, pending, open, null],
    ['an own report sent today', officer, sentToday, open, null],
    ['an own report sent earlier', officer, sentEarlier, open, 'locked'],
    ['an own schedule after the lock', officer, pending, closed, 'locked'],
    ['a schedule of someone else', other, pending, open, 'forbidden'],
    ['a leader', leader, pending, open, 'forbidden'],
    ['a future schedule', officer, future, open, 'not-due'],
    ['an admin after the lock', admin, sentEarlier, closed, null],
    ['an admin with a future schedule', admin, future, open, 'not-due'],
  ])('checks %s', (_, actor, state, clock, expected) => {
    expect(saveFailure(actor, state, clock)).toBe(expected);
  });
});

describe('postponeFailure', () => {
  it.each([
    ['a due schedule', officer, pending, open, null],
    ['a reported schedule', officer, sentToday, open, 'has-result'],
    ['a report sent earlier', officer, sentEarlier, open, 'has-result'],
    ['a future schedule', officer, future, open, 'not-due'],
    ['a locked window', officer, pending, closed, 'locked'],
    ['a schedule of someone else', other, sentToday, open, 'forbidden'],
    ['an admin after the lock', admin, pending, closed, null],
  ])('checks %s', (_, actor, state, clock, expected) => {
    expect(postponeFailure(actor, state, clock)).toBe(expected);
  });
});

describe('deleteFailure', () => {
  const penalized = { ...sentToday, hasPenalty: true };
  it.each([
    ['an own report sent today', officer, sentToday, open, false, null],
    ['an own locked report', officer, sentEarlier, open, false, 'locked'],
    ['a schedule without report', officer, pending, open, false, 'not-found'],
    ['an officer with penalty', officer, penalized, open, true, 'has-penalty'],
    ['an unconfirmed admin', admin, penalized, closed, false, 'has-penalty'],
    ['a confirmed admin', admin, penalized, closed, true, null],
  ])('checks %s', (_, actor, state, clock, withPenalty, expected) => {
    expect(deleteFailure(actor, state, clock, withPenalty)).toBe(expected);
  });
});

describe('isValidVisitDay', () => {
  it.each([
    ['2026-12-22', true],
    ['2026-12-25', true],
    ['2026-12-21', false],
    ['2026-12-26', false],
    ['2026-02-31', false],
  ])('accepts %s: %s', (day, valid) => {
    expect(isValidVisitDay(day, '2026-12-22', today)).toBe(valid);
  });
});
