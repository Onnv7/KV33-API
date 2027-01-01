import { FacilityRecordStatus, Role } from '../../../shared/domain/enums';
import {
  buildOverview,
  type OverviewInput,
  type OverviewSchedule,
} from './overview';

const today = '2027-01-01';
const actor = { id: 'one', role: Role.INSPECTION_OFFICER };
function schedule(
  id: string,
  inspectionDay = today,
  accountId = 'one',
): OverviewSchedule {
  return {
    id,
    accountId,
    officerName: accountId,
    facilityName: id,
    address: null,
    inspectionDay,
    reported: false,
    reportedDay: null,
    postponed: false,
  };
}
function input(): OverviewInput {
  return {
    today,
    batch: { id: 'batch', name: 'Batch' },
    reportWindow: {},
    officers: [
      { id: 'one', name: 'One' },
      { id: 'two', name: 'Two' },
    ],
    managed: [
      { accountId: 'one', status: FacilityRecordStatus.ACTIVE, count: 2 },
      { accountId: 'one', status: FacilityRecordStatus.NEW, count: 1 },
      { accountId: 'one', status: FacilityRecordStatus.ENDED, count: 5 },
      { accountId: 'two', status: FacilityRecordStatus.ACTIVE, count: 8 },
    ],
    schedules: [
      schedule('due'),
      schedule('past', '2026-12-31'),
      schedule('future', '2027-01-08'),
      schedule('other', today, 'two'),
    ],
    reportedDays: [],
    figuresAccounts: [],
    outreach: [],
    penaltyDays: [],
  };
}

describe('buildOverview', () => {
  it('officer view has no team or admin and counts only own rows', () => {
    const view = buildOverview(input(), actor);
    expect(view.team).toBeUndefined();
    expect(view.admin).toBeUndefined();
    expect(view.officer?.counts).toEqual({
      managed: 3,
      dueToday: 1,
      overdue: 1,
      upcoming7: 1,
    });
    expect(view.officer?.schedules.map((row) => row.id)).toEqual([
      'past',
      'due',
    ]);
  });

  it.each([Role.LEADER, Role.DEPUTY])(
    'leader view lists every officer including those without schedules: %s',
    (role) => {
      const data = input();
      data.schedules = data.schedules.filter((row) => row.accountId === 'one');
      const view = buildOverview(data, { id: 'leader', role });
      expect(view.officer).toBeUndefined();
      expect(view.team?.officers).toHaveLength(data.officers.length);
      expect(view.team?.officers[1]).toEqual({
        accountId: 'two',
        name: 'Two',
        managed: 8,
        dueToday: 0,
        reportedToday: 0,
        overdue: 0,
        figuresToday: false,
      });
    },
  );

  it('admin view adds automation and storage', () => {
    const data = {
      ...input(),
      automation: [{ type: 'report', status: 'ok', at: null }],
      storage: { bytes: 10 },
    };
    const view = buildOverview(data, { id: 'admin', role: Role.ADMIN });
    expect(view.admin).toEqual({
      automation: data.automation,
      storage: data.storage,
    });
    expect(view.team).toBeDefined();
  });

  it('trend has 30 consecutive days ending today filled with 0', () => {
    const data = input();
    data.reportedDays = [
      { accountId: 'one', day: today, count: 2 },
      { accountId: 'two', day: today, count: 9 },
    ];
    const trend = buildOverview(data, actor).officer.trend;
    expect(trend).toHaveLength(30);
    expect(trend[0]).toEqual({ day: '2026-12-03', reported: 0, penalties: 0 });
    expect(trend[29]).toEqual({ day: today, reported: 2, penalties: 0 });
    trend
      .slice(1)
      .forEach((point, index) =>
        expect(Date.parse(point.day) - Date.parse(trend[index].day)).toBe(
          86400000,
        ),
      );
  });

  it('no open batch gives managed 0 and batch null', () => {
    const data = { ...input(), batch: null };
    expect(buildOverview(data, actor)).toMatchObject({
      batch: null,
      officer: { counts: { managed: 0 } },
    });
    expect(
      buildOverview(data, {
        id: 'leader',
        role: Role.LEADER,
      }).team?.officers.every((row) => row.managed === 0),
    ).toBe(true);
  });

  it('officer schedules capped at 50, overdue first then due today', () => {
    const data = input();
    data.schedules = [
      ...Array.from({ length: 55 }, (_, index) => schedule(`due-${index}`)),
      schedule('past', '2026-12-30'),
    ];
    const rows = buildOverview(data, actor).officer.schedules;
    expect(rows).toHaveLength(50);
    expect(rows[0].id).toBe('past');
    expect(rows.slice(1).every((row) => row.inspectionDay === today)).toBe(
      true,
    );
  });

  it('progress with no schedules today is all zero', () => {
    const data = { ...input(), schedules: [] };
    expect(buildOverview(data, actor).officer?.progress).toEqual({
      reported: 0,
      pending: 0,
      overdue: 0,
    });
  });

  it('uses inspection status for postponed rows and counts reported today independently of the due day', () => {
    const data = input();
    data.schedules.push(
      { ...schedule('postponed', '2026-12-30'), postponed: true },
      {
        ...schedule('reported', '2026-12-30'),
        reported: true,
        reportedDay: today,
      },
    );
    const view = buildOverview(data, actor).officer;
    expect(view.counts.overdue).toBe(1);
    expect(view.dailyReport).toMatchObject({ reported: 1, due: 1 });
    expect(view.schedules.map((row) => row.id)).toEqual(['past', 'due']);
  });

  it('month totals exclude the previous month and future days', () => {
    const data = input();
    data.reportedDays = [
      { accountId: 'one', day: '2026-12-31', count: 9 },
      { accountId: 'one', day: today, count: 2 },
      { accountId: 'two', day: today, count: 3 },
      { accountId: 'one', day: '2027-01-02', count: 8 },
    ];
    data.outreach = [{ accountId: 'one', today: 1, month: 4 }];
    data.penaltyDays = [
      { accountId: 'one', day: today, count: 2 },
      { accountId: 'two', day: '2027-01-01', count: 3 },
      { accountId: 'two', day: '2026-12-31', count: 7 },
    ];
    expect(
      buildOverview(data, { id: 'leader', role: Role.LEADER }).team?.month,
    ).toEqual({ inspected: 5, outreach: 4, penalties: 5 });
  });
});
