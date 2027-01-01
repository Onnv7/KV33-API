import { Role } from '../../../shared/domain/enums';
import {
  allWeekdays,
  AutomationError,
  nodeTypes,
  vietnamDateTime,
  type AutomationChain,
  type AutomationNode,
  type AutomationRun,
  type InfoCardPlacement,
  type NodeRecord,
  type NodeType,
} from '../domain/automation';
import type {
  AutomationActions,
  AutomationReport,
  AutomationStore,
} from './automation-port';
import { AutomationService } from './automation-service';

const day = '2026-12-28';
const admin = { id: 'admin-1', role: Role.ADMIN };
const at = (time: string) => vietnamDateTime(day, time);

function fixed(
  type: NodeType,
  time: string,
  extra: Partial<AutomationNode> = {},
): AutomationNode {
  return {
    id: type,
    type,
    chainId: null,
    enabled: true,
    runOnFailure: type === 'report_open' || type === 'report_lock',
    timing: { mode: 'fixed', time, weekdays: allWeekdays },
    config: {},
    x: 0,
    y: 0,
    ...extra,
  };
}

function after(
  type: NodeType,
  parentId: string,
  delayMinutes: number,
  extra: Partial<AutomationNode> = {},
): AutomationNode {
  return {
    ...fixed(type, '00:00'),
    runOnFailure: false,
    timing: {
      mode: 'after',
      parentId,
      delayMinutes,
      weekdays: allWeekdays,
      notBefore: null,
    },
    ...extra,
  };
}

const graph = (nodes: AutomationNode[], chains: AutomationChain[] = []) => ({
  chains,
  nodes: [
    ...nodes,
    ...nodeTypes
      .filter((type) => !nodes.some((node) => node.type === type))
      .map((type) => fixed(type, '23:00', { enabled: false })),
  ],
});

class FakeStore implements AutomationStore {
  chainRecords: AutomationChain[] = [];
  records: NodeRecord[] = [];
  placements: InfoCardPlacement[] = [];
  history: AutomationRun[] = [];

  chains() {
    return Promise.resolve(this.chainRecords.map((chain) => ({ ...chain })));
  }

  nodes() {
    return Promise.resolve(this.records.map((node) => ({ ...node })));
  }

  infoCards() {
    return Promise.resolve(this.placements.map((card) => ({ ...card })));
  }

  saveGraph(
    chains: AutomationChain[],
    nodes: NodeRecord[],
    _actorId: string,
    infoCards?: InfoCardPlacement[],
  ) {
    this.chainRecords = chains.map((chain) => ({ ...chain }));
    this.records = nodes.map((node) => ({ ...node }));
    const ids = new Set(chains.map((chain) => chain.id));
    this.placements = (infoCards ?? this.placements).map((card) => ({
      ...card,
      chainId: card.chainId && ids.has(card.chainId) ? card.chainId : null,
    }));
    return Promise.resolve();
  }

  runs(runDay: string) {
    return Promise.resolve(
      this.history
        .filter((run) => run.day === runDay)
        .map((run) => ({ ...run })),
    );
  }

  latestRuns() {
    return Promise.resolve([...this.history].reverse());
  }

  claim(
    type: NodeType,
    runDay: string,
    status: 'running' | 'skipped',
    claimAt: Date,
  ) {
    if (this.history.some((run) => run.type === type && run.day === runDay))
      return Promise.resolve(false);
    this.history.push({
      type,
      day: runDay,
      status,
      error: null,
      startedAt: claimAt.toISOString(),
      finishedAt: status === 'skipped' ? claimAt.toISOString() : null,
    });
    return Promise.resolve(true);
  }

  finish(
    type: NodeType,
    runDay: string,
    status: 'ok' | 'error',
    error: string | null,
    finishAt: Date,
  ) {
    const run = this.history.find(
      (item) => item.type === type && item.day === runDay,
    );
    if (run)
      Object.assign(run, { status, error, finishedAt: finishAt.toISOString() });
    return Promise.resolve();
  }

  clearRuns(types: NodeType[], runDay: string) {
    this.history = this.history.filter(
      (run) => run.day !== runDay || !types.includes(run.type),
    );
    return Promise.resolve();
  }

  expireRunning(before: Date) {
    for (const run of this.history)
      if (run.status === 'running' && new Date(run.startedAt) < before)
        Object.assign(run, {
          status: 'error',
          error: 'Bị gián đoạn',
          finishedAt: before.toISOString(),
        });
    return Promise.resolve();
  }

  status(type: NodeType) {
    return this.history.find((run) => run.type === type && run.day === day)
      ?.status;
  }
}

describe('AutomationService', () => {
  let store: FakeStore;
  let now: Date;
  let failing: Set<NodeType>;
  let calls: NodeType[];
  let actions: AutomationActions;
  let report: jest.Mocked<AutomationReport>;
  let service: AutomationService;

  const seed = (nodes: AutomationNode[], changedAt = at('00:00')) => {
    store.records = nodes.map((node) => ({
      ...node,
      timingChangedAt: changedAt,
    }));
  };

  beforeEach(() => {
    store = new FakeStore();
    now = at('00:00');
    failing = new Set();
    calls = [];
    actions = {
      run: (node) => {
        calls.push(node.type);
        return failing.has(node.type)
          ? Promise.reject(new Error(`${node.type} lỗi`))
          : Promise.resolve();
      },
      linkedAccounts: () =>
        Promise.resolve([
          { accountId: 'acc-1', name: 'Một', role: Role.LEADER },
        ]),
      reminders: () =>
        Promise.resolve([
          {
            kind: 'schedule',
            label: 'Nhắc lịch kiểm tra',
            enabledCount: 1,
            times: ['07:00'],
            lastSentOn: null,
          },
        ]),
    };
    report = {
      window: jest.fn().mockResolvedValue({
        isOpen: false,
        manual: false,
        nextChangeAt: null,
        openTime: '05:00',
        lockTime: '18:30',
      }),
      setTimes: jest.fn().mockResolvedValue(undefined),
      setNextChange: jest.fn().mockResolvedValue(undefined),
    };
    service = new AutomationService(store, actions, report, () => now);
  });

  it('does not fire a card whose time passed before the last save', async () => {
    now = at('19:00');
    await service.save(
      admin,
      graph([fixed('report_open', '05:00'), fixed('report_lock', '18:30')]),
    );
    await service.tick();
    expect(calls).toEqual([]);
    const moved = { ...fixed('report_open', '06:00'), x: 40 };
    await service.save(admin, graph([moved, fixed('report_lock', '18:30')]));
    await service.tick();
    expect(calls).toEqual([]);
    expect(store.records[0].timingChangedAt).toEqual(at('19:00'));
  });

  it('keeps the previous change time when only the position or chain changes', async () => {
    const changedAt = at('01:00');
    const base = graph([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
    ]).nodes;
    seed(base, changedAt);
    now = at('04:00');
    const chain = {
      id: 'evening',
      name: 'Chuỗi 23:00',
      x: 0,
      y: 0,
      width: 320,
      height: 160,
      collapsed: false,
    };
    const nodes = base.map((node) =>
      node.type === 'report_open'
        ? { ...node, x: 300 }
        : node.type === 'daily_word'
          ? { ...node, chainId: 'evening' }
          : node,
    );
    const view = await service.save(admin, graph(nodes, [chain]));
    expect(store.records.map((node) => node.timingChangedAt)).toEqual(
      nodeTypes.map(() => changedAt),
    );
    expect(view.chains).toEqual([chain]);
    expect(view.nodes.find((node) => node.type === 'daily_word')?.chainId).toBe(
      'evening',
    );
    expect(view.reminders).toEqual([
      expect.objectContaining({ kind: 'schedule', times: ['07:00'] }),
    ]);
    now = at('05:00');
    await service.tick();
    expect(calls).toEqual(['report_open']);
  });

  it('lists every info card with a default placement and summary', async () => {
    seed(graph([]).nodes);
    const { infoCards } = await service.view(admin);
    expect(infoCards.map((card) => card.key)).toEqual([
      'zalo_schedule',
      'zalo_pending',
      'zalo_daily_stats',
      'system_zalo_poll',
      'system_zalo_cleanup',
      'system_word_cleanup',
    ]);
    expect(infoCards[0]).toEqual({
      key: 'zalo_schedule',
      chainId: null,
      x: 0,
      y: 0,
      label: 'Nhắc lịch kiểm tra',
      kind: 'reminder',
      summary: '1 người · 07:00',
    });
    expect(infoCards[1]).toMatchObject({
      label: 'Nhắc chưa nhập báo cáo',
      summary: 'Chưa ai bật',
    });
    expect(infoCards[3]).toMatchObject({
      label: 'Nhận tin Zalo',
      kind: 'system',
      summary: 'Mỗi 2 giây',
    });
  });

  it('saves info card placements and keeps them when omitted', async () => {
    const chain = {
      id: 'evening',
      name: 'Nhóm tối',
      x: 0,
      y: 0,
      width: 320,
      height: 160,
      collapsed: false,
    };
    const nodes = graph([]).nodes;
    await service.save(admin, {
      ...graph(nodes, [chain]),
      infoCards: [{ key: 'zalo_pending', chainId: 'evening', x: 12, y: 34 }],
    });
    const view = await service.save(admin, graph(nodes, [chain]));
    expect(
      view.infoCards.find((card) => card.key === 'zalo_pending'),
    ).toMatchObject({ chainId: 'evening', x: 12, y: 34 });
    const ungrouped = await service.save(admin, graph(nodes));
    expect(
      ungrouped.infoCards.find((card) => card.key === 'zalo_pending'),
    ).toMatchObject({ chainId: null, x: 12, y: 34 });
  });

  it('rejects info cards with an unknown key or group', async () => {
    const nodes = graph([]).nodes;
    await expect(
      service.save(admin, {
        ...graph(nodes),
        infoCards: [{ key: 'unknown', chainId: null, x: 0, y: 0 }],
      }),
    ).rejects.toThrow('Thẻ thông tin không tồn tại.');
    await expect(
      service.save(admin, {
        ...graph(nodes),
        infoCards: [{ key: 'zalo_pending', chainId: 'missing', x: 0, y: 0 }],
      }),
    ).rejects.toThrow('Thẻ thông tin thuộc nhóm không tồn tại.');
  });

  it('locks after a failed random card when runOnFailure', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('figures_random', '18:00'),
      after('report_lock', 'figures_random', 30, { runOnFailure: true }),
    ]);
    failing.add('figures_random');
    now = at('18:00');
    await service.tick();
    expect(store.status('figures_random')).toBe('error');
    expect(store.status('report_lock')).toBeUndefined();
    now = at('18:30');
    await service.tick();
    expect(store.status('report_lock')).toBe('ok');
    expect(calls).toEqual(['report_open', 'figures_random', 'report_lock']);
  });

  it('runs a chain fixed then after 0 then after 5 at the right ticks', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
      fixed('figures_random', '17:00'),
      after('daily_word', 'figures_random', 0),
      after('zalo_word_link', 'daily_word', 5),
    ]);
    now = at('16:59');
    await service.tick();
    calls = [];
    now = at('17:00');
    await service.tick();
    expect(calls).toEqual(['figures_random', 'daily_word']);
    now = at('17:04');
    await service.tick();
    expect(calls).toEqual(['figures_random', 'daily_word']);
    now = at('17:05');
    await service.tick();
    expect(calls).toEqual(['figures_random', 'daily_word', 'zalo_word_link']);
  });

  it('records an error and skips a child without runOnFailure', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
      fixed('daily_word', '17:00'),
      after('zalo_word_link', 'daily_word', 0),
    ]);
    failing.add('daily_word');
    now = at('17:00');
    await service.tick();
    const run = store.history.find((item) => item.type === 'daily_word');
    expect(run).toMatchObject({ status: 'error', error: 'daily_word lỗi' });
    expect(store.status('zalo_word_link')).toBe('skipped');
    expect(calls).not.toContain('zalo_word_link');
  });

  it('records a disabled card as skipped at its time', async () => {
    seed([
      fixed('report_open', '05:00', { enabled: false }),
      fixed('report_lock', '18:30'),
    ]);
    now = at('05:00');
    await service.tick();
    expect(store.status('report_open')).toBe('skipped');
    expect(calls).toEqual([]);
  });

  it('does not run a card twice when the claim is taken', async () => {
    seed([fixed('report_open', '05:00'), fixed('report_lock', '18:30')]);
    now = at('05:00');
    await Promise.all([service.tick(), service.tick()]);
    expect(calls).toEqual(['report_open']);
  });

  it('marks a stuck running card as interrupted', async () => {
    seed([fixed('report_open', '05:00'), fixed('report_lock', '18:30')]);
    await store.claim('report_open', day, 'running', at('05:00'));
    now = at('05:31');
    await service.tick();
    expect(store.history[0]).toMatchObject({
      status: 'error',
      error: 'Bị gián đoạn',
    });
  });

  it('rerun skips cards that already succeeded', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
      fixed('daily_word', '17:00'),
      after('zalo_word_link', 'daily_word', 0),
    ]);
    failing.add('zalo_word_link');
    now = at('17:00');
    await service.tick();
    expect(store.status('daily_word')).toBe('ok');
    expect(store.status('zalo_word_link')).toBe('error');
    await expect(service.rerun(admin, 'daily_word')).rejects.toThrow(
      'Chỉ chạy lại thẻ lỗi hoặc bị bỏ qua.',
    );
    failing.clear();
    calls = [];
    now = at('17:10');
    await service.rerun(admin, 'zalo_word_link');
    expect(calls).toEqual(['zalo_word_link']);
    expect(store.status('zalo_word_link')).toBe('ok');
  });

  it('rerun clears failed descendants so they follow the new finish', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
      fixed('daily_word', '17:00'),
      after('zalo_word_link', 'daily_word', 5),
    ]);
    failing.add('daily_word');
    now = at('17:00');
    await service.tick();
    now = at('17:05');
    await service.tick();
    expect(store.status('zalo_word_link')).toBe('skipped');
    failing.clear();
    calls = [];
    now = at('17:20');
    await service.rerun(admin, 'daily_word');
    expect(calls).toEqual(['daily_word']);
    expect(store.status('zalo_word_link')).toBeUndefined();
    now = at('17:25');
    await service.tick();
    expect(calls).toEqual(['daily_word', 'zalo_word_link']);
  });

  it('rerun keeps a disabled card skipped', async () => {
    seed([
      fixed('report_open', '05:00'),
      fixed('report_lock', '18:30'),
      fixed('daily_word', '17:00', { enabled: false }),
    ]);
    now = at('17:00');
    await service.tick();
    await service.rerun(admin, 'daily_word');
    expect(store.status('daily_word')).toBe('skipped');
    expect(calls).not.toContain('daily_word');
  });

  it('mirrors fixed open and lock times and the next change on save', async () => {
    now = at('12:00');
    const view = await service.save(
      admin,
      graph([fixed('report_open', '06:00'), fixed('report_lock', '19:00')]),
    );
    expect(report.setTimes).toHaveBeenCalledWith({
      openTime: '06:00',
      lockTime: '19:00',
    });
    expect(report.setNextChange).toHaveBeenLastCalledWith(at('19:00'));
    expect(view).toMatchObject({
      today: day,
      expected: {
        report_open: at('06:00').toISOString(),
        report_lock: at('19:00').toISOString(),
      },
      linkedAccounts: [{ accountId: 'acc-1' }],
    });
    expect(view.systemJobs).toHaveLength(4);
  });

  it('sets the next window change after a tick', async () => {
    seed([fixed('report_open', '05:00'), fixed('report_lock', '18:30')]);
    now = at('05:00');
    await service.tick();
    expect(report.setNextChange).toHaveBeenLastCalledWith(at('18:30'));
  });

  it('rejects a non-admin and an invalid diagram', async () => {
    const officer = { id: 'o', role: Role.INSPECTION_OFFICER };
    await expect(service.view(officer)).rejects.toMatchObject({
      reason: 'forbidden',
    });
    await expect(service.rerun(officer, 'daily_word')).rejects.toMatchObject({
      reason: 'forbidden',
    });
    await expect(
      service.save(admin, {
        chains: [],
        nodes: [fixed('report_open', '05:00')],
      }),
    ).rejects.toBeInstanceOf(AutomationError);
  });

  it('returns the latest run when today has none', async () => {
    seed([fixed('report_open', '05:00'), fixed('report_lock', '18:30')]);
    await store.claim('report_lock', '2026-12-27', 'running', at('00:00'));
    const view = await service.view(admin);
    expect(view.runs).toEqual([
      expect.objectContaining({ type: 'report_lock', day: '2026-12-27' }),
    ]);
  });
});
