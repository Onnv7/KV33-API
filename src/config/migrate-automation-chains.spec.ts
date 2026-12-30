import type { DataSource } from 'typeorm';
import { migrateAutomationChains } from './seed-automation';

const now = new Date('2026-12-30T03:00:00.000Z');

const fixed = (time: string) =>
  JSON.stringify({ mode: 'fixed', time, weekdays: [0, 1, 2, 3, 4, 5, 6] });
const after = (parentId: string, delayMinutes = 0) =>
  JSON.stringify({ mode: 'after', parentId, delayMinutes });

const legacyNodes = () => [
  { id: 'open', type: 'report_open', timing: fixed('05:00'), x: 0, y: 0 },
  { id: 'lock', type: 'report_lock', timing: fixed('18:30'), x: 0, y: 160 },
  {
    id: 'random',
    type: 'figures_random',
    timing: fixed('17:00'),
    x: 0,
    y: 320,
  },
  { id: 'word', type: 'daily_word', timing: after('random'), x: 260, y: 320 },
  {
    id: 'zalo',
    type: 'zalo_word_link',
    timing: after('word', 5),
    x: 520,
    y: 320,
  },
];

function database(nodes: unknown[], chains: unknown[] = []) {
  const writes: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn((sql: string, params: unknown[] = []) => {
    if (sql.startsWith('SELECT 1 FROM automation_chain'))
      return Promise.resolve(chains);
    if (sql.startsWith('SELECT id, type, timing, x, y FROM automation_node'))
      return Promise.resolve(nodes);
    writes.push({ sql, params });
    return Promise.resolve([]);
  });
  const manager = { query };
  const transaction = jest.fn((work: (value: typeof manager) => unknown) =>
    work(manager),
  );
  const dataSource = { query, transaction } as unknown as DataSource;
  const of = (text: string) => writes.filter(({ sql }) => sql.includes(text));
  return { dataSource, transaction, writes, of };
}

describe('migrateAutomationChains', () => {
  it('groups connected cards into a named chain with relative positions', async () => {
    const db = database(legacyNodes());
    await migrateAutomationChains(db.dataSource, now);
    const [chain] = db.of('INSERT INTO automation_chain');
    expect(db.of('INSERT INTO automation_chain')).toHaveLength(1);
    const [chainId, name, x, y, width, height] = chain.params;
    expect({ name, x, y }).toEqual({ name: 'Chuỗi 17:00', x: -20, y: 280 });
    expect(width).toBeGreaterThanOrEqual(540 + 20);
    expect(height).toBeGreaterThanOrEqual(160);
    expect(
      db.of('UPDATE automation_node SET chain_id').map((w) => w.params),
    ).toEqual([
      [chainId, 20, 40, 'random'],
      [chainId, 280, 40, 'word'],
      [chainId, 540, 40, 'zalo'],
    ]);
    expect(db.of('INSERT INTO automation_node')).toEqual([]);
  });

  it('dedupes chain names and adds missing types standalone and disabled', async () => {
    const db = database([
      { id: 'open', type: 'report_open', timing: fixed('17:00'), x: 0, y: 0 },
      { id: 'lock', type: 'report_lock', timing: after('open'), x: 260, y: 0 },
      {
        id: 'random',
        type: 'figures_random',
        timing: fixed('17:00'),
        x: 0,
        y: 300,
      },
      {
        id: 'word',
        type: 'daily_word',
        timing: after('random'),
        x: 260,
        y: 300,
      },
    ]);
    await migrateAutomationChains(db.dataSource, now);
    expect(
      db.of('INSERT INTO automation_chain').map((w) => w.params[1]),
    ).toEqual(['Chuỗi 17:00', 'Chuỗi 17:00 (2)']);
    const [missing] = db.of('INSERT INTO automation_node');
    expect(missing.params[1]).toBe('zalo_word_link');
    expect(missing.sql).toContain('NULL, 0');
    expect(JSON.parse(missing.params[4] as string)).toEqual({
      mode: 'fixed',
      time: '07:00',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(JSON.parse(missing.params[5] as string)).toEqual({
      roles: [],
      accountIds: [],
    });
  });

  it('makes a card whose parent is gone the fixed head of its own chain', async () => {
    const nodes = legacyNodes().map((node) =>
      node.id === 'word' ? { ...node, timing: after('gone') } : node,
    );
    const db = database(nodes);
    await migrateAutomationChains(db.dataSource, now);
    const fixes = db.of('UPDATE automation_node SET timing');
    expect(fixes.map((w) => w.params[1])).toEqual(['word']);
    expect(JSON.parse(fixes[0].params[0] as string)).toMatchObject({
      mode: 'fixed',
      time: '07:00',
    });
    expect(
      db.of('INSERT INTO automation_chain').map((w) => w.params[1]),
    ).toEqual(['Chuỗi 07:00']);
    expect(
      db.of('UPDATE automation_node SET chain_id').map((w) => w.params[3]),
    ).toEqual(['word', 'zalo']);
  });

  it('does nothing when chains exist or the graph needs no chains', async () => {
    const withChains = database(legacyNodes(), [{ 1: 1 }]);
    await migrateAutomationChains(withChains.dataSource, now);
    expect(withChains.transaction).not.toHaveBeenCalled();
    const flat = database(
      legacyNodes().map((node) => ({ ...node, timing: fixed('07:00') })),
    );
    await migrateAutomationChains(flat.dataSource, now);
    expect(flat.transaction).not.toHaveBeenCalled();
  });
});
