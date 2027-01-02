import { Role } from '../../../shared/domain/enums';
import type { OverviewStore } from './overview-port';
import { OverviewService } from './overview-service';

function setup(today = '2027-01-01') {
  const store = {
    openBatch: jest.fn().mockResolvedValue({ id: 'batch', name: 'Batch' }),
    officers: jest.fn().mockResolvedValue([]),
    managed: jest.fn().mockResolvedValue([]),
    schedules: jest.fn().mockResolvedValue([]),
    reportedDays: jest.fn().mockResolvedValue([]),
    figuresAccounts: jest.fn().mockResolvedValue([]),
    outreach: jest.fn().mockResolvedValue([]),
    inspectedDays: jest.fn().mockResolvedValue([]),
    penaltyDays: jest.fn().mockResolvedValue([]),
    automation: jest.fn().mockResolvedValue([]),
  } satisfies OverviewStore;
  const reports = { window: jest.fn().mockResolvedValue({ isOpen: true }) };
  const plans = { usage: jest.fn().mockResolvedValue({ count: 2, bytes: 20 }) };
  const service = new OverviewService(store, reports, plans, () => today);
  return { store, reports, plans, service };
}

describe('OverviewService', () => {
  it('officer scope forces own accountId on every store call', async () => {
    const { store, reports, service } = setup();
    const view = await service.view({
      id: 'one',
      role: Role.INSPECTION_OFFICER,
    });
    const scope = {
      accountId: 'one',
      today: '2027-01-01',
      from: '2026-12-03',
      to: '2027-01-08',
    };
    expect(store.officers).toHaveBeenCalledWith('one');
    expect(store.managed).toHaveBeenCalledWith('batch', 'one');
    expect(store.figuresAccounts).toHaveBeenCalledWith('2027-01-01', 'one');
    for (const method of ['schedules', 'reportedDays', 'outreach'] as const)
      expect(store[method]).toHaveBeenCalledWith(scope);
    expect(store.penaltyDays).toHaveBeenCalledWith({
      accountId: 'one',
      from: '2026-12-03',
      to: '2027-01-01',
    });
    expect(reports.window).toHaveBeenCalledTimes(1);
    expect(view.reportWindow).toEqual({ isOpen: true });
    expect(view.team).toBeUndefined();
    expect(view.admin).toBeUndefined();
  });

  it.each([Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER])(
    'automation and storage only requested for admin: %s',
    async (role) => {
      const { service, store, plans } = setup();
      const view = await service.view({ id: 'one', role });
      expect(store.automation).toHaveBeenCalledTimes(
        role === Role.ADMIN ? 1 : 0,
      );
      expect(plans.usage).toHaveBeenCalledTimes(role === Role.ADMIN ? 1 : 0);
      if (role === Role.ADMIN) {
        expect(store.automation).toHaveBeenCalledWith('2027-01-01');
        expect(view.admin?.storage).toEqual({ count: 2, bytes: 20 });
      }
    },
  );

  it('no open batch skips managed query', async () => {
    const { store, service } = setup();
    store.openBatch.mockResolvedValue(null);
    const view = await service.view({
      id: 'one',
      role: Role.INSPECTION_OFFICER,
    });
    expect(store.managed).not.toHaveBeenCalled();
    expect(view.batch).toBeNull();
    expect(view.officer?.counts.managed).toBe(0);
  });

  it('includes the whole month when it starts before the trend', async () => {
    const { store, service } = setup('2027-01-31');
    await service.view({ id: 'leader', role: Role.LEADER });
    expect(store.reportedDays).toHaveBeenCalledWith({
      accountId: undefined,
      today: '2027-01-31',
      from: '2027-01-01',
      to: '2027-02-07',
    });
  });
});

describe('OverviewService.officerStats', () => {
  it('reads reported activity in the chosen range for the own officer', async () => {
    const { store, service } = setup();
    const view = await service.officerStats(
      { id: 'one', role: Role.INSPECTION_OFFICER },
      { from: '2027-01-01', to: '2027-01-31' },
    );
    const range = { accountId: 'one', from: '2027-01-01', to: '2027-01-31' };
    expect(store.inspectedDays).toHaveBeenCalledWith(range);
    expect(store.penaltyDays).toHaveBeenCalledWith(range);
    expect(store.managed).toHaveBeenCalledWith('batch', 'one');
    expect(view.from).toBe('2027-01-01');
  });

  it('defaults to today and reads every officer for leaders', async () => {
    const { store, service } = setup();
    const view = await service.officerStats({ id: 'l', role: Role.LEADER });
    expect(store.officers).toHaveBeenCalledWith(undefined);
    expect(view).toMatchObject({ from: '2027-01-01', to: '2027-01-01' });
  });
});
