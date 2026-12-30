import type { DataSource } from 'typeorm';
import { legacyWindowOpen, seedAutomation } from './seed-automation';

type Rows = {
  nodes: unknown[];
  window: Record<string, unknown>[];
  figures: Record<string, unknown>[];
  word: Record<string, unknown>[];
  recipients: { accountId: string }[];
};

const now = new Date('2026-12-30T03:00:00.000Z');

function database(rows: Partial<Rows> = {}) {
  const data: Rows = {
    nodes: [],
    window: [
      {
        open_time: '05:00',
        lock_time: '18:30',
        manual_open: null,
        manual_at: null,
        source: 'automation',
      },
    ],
    figures: [{ auto_time: '17:00', weekdays: '[1,2,3,4,5]' }],
    word: [{ auto_time: '18:10' }],
    recipients: [{ accountId: 'account-1' }, { accountId: 'account-2' }],
    ...rows,
  };
  const writes: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    if (sql.startsWith('SELECT 1 FROM automation_node'))
      return Promise.resolve(data.nodes);
    if (sql.startsWith('SELECT 1 FROM automation_chain'))
      return Promise.resolve([{ 1: 1 }]);
    if (sql.includes('FROM report_window')) return Promise.resolve(data.window);
    if (sql.includes('FROM figures_random_settings'))
      return Promise.resolve(data.figures);
    if (sql.includes('FROM daily_word_template'))
      return Promise.resolve(data.word);
    if (sql.includes('FROM notify_reminder'))
      return Promise.resolve(data.recipients);
    writes.push({ sql, params });
    return Promise.resolve([]);
  });
  const manager = { query };
  const transaction = jest.fn((work: (value: typeof manager) => unknown) =>
    work(manager),
  );
  const dataSource = { query, transaction } as unknown as DataSource;
  const nodes = () =>
    writes
      .filter(({ sql }) => sql.includes('INSERT INTO automation_node'))
      .map(({ params }) => ({
        id: params[0] as string,
        type: params[1] as string,
        enabled: params[2],
        runOnFailure: params[3],
        timingChangedAt: params[4],
        timing: JSON.parse(params[5] as string) as unknown,
        config: JSON.parse(params[6] as string) as unknown,
        x: params[7] as number,
        y: params[8] as number,
      }));
  const byType = () => {
    const found = new Map(nodes().map((node) => [node.type, node]));
    return (type: string) => {
      const node = found.get(type);
      if (!node) throw new Error(`missing ${type}`);
      return node;
    };
  };
  const windowWrites = () =>
    writes.filter(({ sql }) => sql.includes('report_window'));
  return { dataSource, transaction, writes, nodes, byType, windowWrites };
}

describe('seedAutomation', () => {
  it('seeds five cards from the old settings on an empty table', async () => {
    const db = database();
    await seedAutomation(db.dataSource, now);
    const nodes = db.nodes();
    const node = db.byType();
    expect(nodes).toHaveLength(5);
    expect(nodes.every((item) => item.timingChangedAt === now)).toBe(true);
    expect(node('report_open')).toMatchObject({
      enabled: true,
      runOnFailure: true,
      timing: { mode: 'fixed', time: '05:00', weekdays: [0, 1, 2, 3, 4, 5, 6] },
      config: {},
      x: 0,
      y: 0,
    });
    expect(node('report_lock')).toMatchObject({
      enabled: true,
      runOnFailure: true,
      timing: { mode: 'fixed', time: '18:30', weekdays: [0, 1, 2, 3, 4, 5, 6] },
      x: 0,
      y: 160,
    });
    expect(node('figures_random')).toMatchObject({
      enabled: true,
      runOnFailure: false,
      timing: { mode: 'fixed', time: '17:00', weekdays: [1, 2, 3, 4, 5] },
    });
    expect(node('daily_word')).toMatchObject({
      enabled: true,
      runOnFailure: false,
      timing: { mode: 'fixed', time: '18:10', weekdays: [0, 1, 2, 3, 4, 5, 6] },
    });
    expect(node('zalo_word_link')).toMatchObject({
      enabled: true,
      runOnFailure: false,
      timing: {
        mode: 'after',
        parentId: node('daily_word').id,
        delayMinutes: 0,
      },
      config: { roles: [], accountIds: ['account-1', 'account-2'] },
      x: node('daily_word').x + 260,
      y: node('daily_word').y,
    });
  });

  it('seeds disabled cards with default times when nothing was scheduled', async () => {
    const db = database({
      figures: [{ auto_time: null, weekdays: null }],
      word: [],
      recipients: [],
    });
    await seedAutomation(db.dataSource, now);
    const node = db.byType();
    expect(node('figures_random')).toMatchObject({
      enabled: false,
      timing: { time: '17:00', weekdays: [0, 1, 2, 3, 4, 5, 6] },
    });
    expect(node('daily_word')).toMatchObject({
      enabled: false,
      timing: { time: '18:00' },
    });
    expect(node('zalo_word_link')).toMatchObject({
      enabled: false,
      config: { roles: [], accountIds: [] },
    });
  });

  it('leaves a non-empty table untouched', async () => {
    const db = database({ nodes: [{ 1: 1 }] });
    await seedAutomation(db.dataSource, now);
    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
  });

  it('stores the legacy open state as an automation event', async () => {
    const db = database();
    await seedAutomation(db.dataSource, now);
    expect(db.windowWrites()).toEqual([
      {
        sql: expect.stringContaining('UPDATE report_window') as string,
        params: [true, now, 1],
      },
    ]);
  });

  it('keeps a manual window untouched', async () => {
    const db = database({
      window: [
        {
          open_time: '05:00',
          lock_time: '18:30',
          manual_open: 0,
          manual_at: now,
          source: 'manual',
        },
      ],
    });
    await seedAutomation(db.dataSource, now);
    expect(db.nodes()).toHaveLength(5);
    expect(db.windowWrites()).toEqual([]);
  });

  it('creates the window row when it is missing', async () => {
    const db = database({ window: [] });
    await seedAutomation(db.dataSource, new Date('2026-12-30T13:00:00.000Z'));
    expect(db.windowWrites()).toEqual([
      {
        sql: expect.stringContaining('INSERT INTO report_window') as string,
        params: [1, '05:00', '18:30', false, expect.any(Date)],
      },
    ]);
  });
});

describe('legacyWindowOpen', () => {
  const times = { openTime: '05:00', lockTime: '18:30' };

  it('is open at 10:00 between 05:00 and 18:30', () => {
    expect(
      legacyWindowOpen({ ...times, manualOpen: null, manualAt: null }, now),
    ).toBe(true);
  });

  it('is locked at 20:00', () => {
    expect(
      legacyWindowOpen(
        { ...times, manualOpen: null, manualAt: null },
        new Date('2026-12-30T13:00:00.000Z'),
      ),
    ).toBe(false);
  });

  it('keeps a manual opening until the next boundary', () => {
    const manualAt = new Date('2026-12-30T12:00:00.000Z');
    expect(
      legacyWindowOpen(
        { ...times, manualOpen: true, manualAt },
        new Date('2026-12-30T15:00:00.000Z'),
      ),
    ).toBe(true);
    expect(
      legacyWindowOpen(
        { ...times, manualOpen: true, manualAt },
        new Date('2026-12-30T22:00:00.000Z'),
      ),
    ).toBe(true);
    expect(
      legacyWindowOpen(
        { ...times, manualOpen: false, manualAt },
        new Date('2026-12-30T22:00:00.000Z'),
      ),
    ).toBe(true);
  });
});
