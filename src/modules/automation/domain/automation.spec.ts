import { Role } from '../../../shared/domain/enums';
import {
  allWeekdays,
  AutomationError,
  decide,
  dueAt,
  expectedAt,
  nextWindowChange,
  orderNodes,
  timingChanged,
  validateGraph,
  vietnamDateTime,
  type AutomationChain,
  type AutomationNode,
  type AutomationRun,
} from './automation';

const fixed = (
  id: string,
  type: AutomationNode['type'],
  time: string,
  weekdays = allWeekdays,
): AutomationNode => ({
  id,
  type,
  chainId: null,
  enabled: true,
  runOnFailure: false,
  timing: { mode: 'fixed', time, weekdays },
  config: {},
  x: 0,
  y: 0,
});

const after = (
  id: string,
  type: AutomationNode['type'],
  parentId: string,
  delayMinutes = 0,
  weekdays = allWeekdays,
  notBefore: string | null = null,
): AutomationNode => ({
  ...fixed(id, type, '00:00'),
  timing: { mode: 'after', parentId, delayMinutes, weekdays, notBefore },
});

const run = (
  type: AutomationNode['type'],
  status: AutomationRun['status'],
  finishedAt: string | null,
  day = '2026-12-28',
): AutomationRun => ({
  type,
  day,
  status,
  error: null,
  startedAt: finishedAt ?? new Date().toISOString(),
  finishedAt,
});

const byId = (nodes: AutomationNode[]) =>
  new Map(nodes.map((node) => [node.id, node]));

const base = [
  fixed('open', 'report_open', '05:00'),
  fixed('lock', 'report_lock', '18:30'),
];

const chain = (id: string, name: string): AutomationChain => ({
  id,
  name,
  x: 0,
  y: 0,
  width: 320,
  height: 160,
  collapsed: false,
});

const inChain = (node: AutomationNode, chainId: string) => ({
  ...node,
  chainId,
});

const zalo = (parentId: string, chainId: string | null = 'evening') => ({
  ...after('zalo', 'zalo_word_link', parentId),
  chainId,
  config: { roles: [Role.LEADER], accountIds: [] },
});

const graph = (overrides: Partial<Record<string, unknown>> = {}) => ({
  chains: [chain('evening', 'Chuỗi 18:00')],
  nodes: [
    ...base,
    fixed('figures', 'figures_random', '17:00'),
    inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
    zalo('word'),
  ],
  ...overrides,
});

const withNodes = (
  nodes: unknown[],
  chains = [chain('evening', 'Chuỗi 18:00')],
) => graph({ chains, nodes });

const invalidMessage = (input: unknown, accounts = new Set<string>()) => {
  try {
    validateGraph(input, accounts);
  } catch (error) {
    expect(error).toBeInstanceOf(AutomationError);
    return (error as AutomationError).message;
  }
  throw new Error('expected validation to fail');
};

describe('validateGraph', () => {
  it('accepts a valid diagram and normalizes it', () => {
    const { chains, nodes } = validateGraph(
      graph({
        chains: [{ ...chain('evening', '  Chuỗi 18:00 '), extra: 1 }],
        nodes: [
          ...base,
          fixed('figures', 'figures_random', '17:00'),
          inChain(fixed('word', 'daily_word', '18:00', [3, 1, 1]), 'evening'),
          {
            ...zalo('word'),
            config: { roles: [Role.LEADER], accountIds: ['a1'], extra: 1 },
          },
        ],
      }),
      new Set(['a1']),
    );
    expect(chains).toEqual([chain('evening', 'Chuỗi 18:00')]);
    expect(nodes[3]).toMatchObject({
      chainId: 'evening',
      timing: { mode: 'fixed', time: '18:00', weekdays: [1, 3] },
    });
    expect(nodes[4].config).toEqual({
      roles: [Role.LEADER],
      accountIds: ['a1'],
    });
  });

  it('treats a missing chainId as standalone and allows empty chains', () => {
    const open: Partial<AutomationNode> = { ...base[0] };
    delete open.chainId;
    const { nodes } = validateGraph(
      withNodes(
        [
          open,
          base[1],
          fixed('figures', 'figures_random', '17:00'),
          fixed('word', 'daily_word', '18:00'),
          { ...fixed('zalo', 'zalo_word_link', '18:10'), enabled: false },
        ],
        [chain('evening', 'Chuỗi 18:00'), chain('empty', 'Trống')],
      ),
      new Set(),
    );
    expect(nodes[0].chainId).toBeNull();
  });

  it('rejects a group whose parent card was moved out', () => {
    expect(
      invalidMessage(
        withNodes([
          ...base,
          fixed('figures', 'figures_random', '17:00'),
          fixed('word', 'daily_word', '18:00'),
          zalo('word'),
        ]),
      ),
    ).toBe('Thẻ "Gửi link Word qua Zalo" chỉ nối được với thẻ cùng nhóm.');
  });

  it('allows several fixed jobs in one group', () => {
    const { nodes } = validateGraph(
      withNodes([
        ...base,
        inChain(fixed('figures', 'figures_random', '17:00'), 'evening'),
        inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
        {
          ...inChain(fixed('zalo', 'zalo_word_link', '18:10'), 'evening'),
          config: { roles: [Role.LEADER], accountIds: [] },
        },
      ]),
      new Set(),
    );
    expect(
      nodes
        .filter((node) => node.chainId === 'evening')
        .map((node) => node.timing.mode),
    ).toEqual(['fixed', 'fixed', 'fixed']);
  });

  it('rejects a standalone card that waits for another card', () => {
    expect(
      invalidMessage(
        withNodes([
          ...base,
          fixed('figures', 'figures_random', '17:00'),
          inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
          zalo('word', null),
        ]),
      ),
    ).toBe('Thẻ "Gửi link Word qua Zalo" chạy riêng phải có giờ cụ thể.');
  });

  it('rejects after-parent in another group', () => {
    expect(
      invalidMessage(
        withNodes(
          [
            ...base,
            inChain(fixed('figures', 'figures_random', '17:00'), 'other'),
            inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
            zalo('figures'),
          ],
          [chain('evening', 'Chuỗi 18:00'), chain('other', 'Chuỗi 17:00')],
        ),
      ),
    ).toBe('Thẻ "Gửi link Word qua Zalo" chỉ nối được với thẻ cùng nhóm.');
  });

  it('rejects a card in an unknown chain', () => {
    expect(
      invalidMessage(
        withNodes([
          ...base,
          inChain(fixed('figures', 'figures_random', '17:00'), 'ghost'),
          inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
          zalo('word'),
        ]),
      ),
    ).toBe('Thẻ "Tạo số ngẫu nhiên" thuộc nhóm không tồn tại.');
  });

  it.each([
    ['an empty name', [chain('evening', '   ')]],
    ['a long name', [chain('evening', 'x'.repeat(61))]],
    [
      'a duplicate name ignoring case',
      [chain('evening', 'Chuỗi 18:00'), chain('other', 'CHUỖI 18:00')],
    ],
  ])('rejects %s', (_label, chains) => {
    expect(invalidMessage(graph({ chains }))).toContain(
      'không hợp lệ hoặc bị trùng',
    );
  });

  it('rejects a missing card type', () => {
    expect(
      invalidMessage(
        withNodes([
          base[0],
          fixed('figures', 'figures_random', '17:00'),
          inChain(fixed('word', 'daily_word', '18:00'), 'evening'),
          zalo('word'),
        ]),
      ),
    ).toBe('Thiếu thẻ "Khóa báo cáo".');
  });

  it('rejects a cycle A to B to A', () => {
    expect(
      invalidMessage(
        withNodes([
          ...base,
          inChain(fixed('figures', 'figures_random', '17:00'), 'evening'),
          inChain(after('word', 'daily_word', 'zalo'), 'evening'),
          zalo('word'),
        ]),
      ),
    ).toContain('vòng lặp');
  });

  const nodes = graph().nodes;
  it.each([
    ['a non-object body', []],
    ['missing chains', { nodes }],
    [
      'a duplicate type',
      withNodes([...nodes, fixed('x', 'report_open', '06:00')]),
    ],
    [
      'an unknown type',
      withNodes([...nodes, { ...base[0], id: 'x', type: 'other' }]),
    ],
    [
      'a bad time',
      withNodes([fixed('open', 'report_open', '25:00'), ...nodes.slice(1)]),
    ],
    [
      'empty weekdays',
      withNodes([fixed('open', 'report_open', '05:00', []), ...nodes.slice(1)]),
    ],
    [
      'a weekday out of range',
      withNodes([
        fixed('open', 'report_open', '05:00', [7]),
        ...nodes.slice(1),
      ]),
    ],
    ['a missing parent', withNodes([...nodes.slice(0, 4), zalo('none')])],
    ['a self parent', withNodes([...nodes.slice(0, 4), zalo('zalo')])],
    [
      'a delay over 720',
      withNodes([
        ...nodes.slice(0, 4),
        {
          ...zalo('word'),
          timing: {
            mode: 'after',
            parentId: 'word',
            delayMinutes: 721,
            weekdays: allWeekdays,
          },
        },
      ]),
    ],
    [
      'a chained card without weekdays',
      withNodes([
        ...nodes.slice(0, 4),
        {
          ...zalo('word'),
          timing: {
            mode: 'after',
            parentId: 'word',
            delayMinutes: 0,
            weekdays: [],
          },
        },
      ]),
    ],
    [
      'a zalo card without recipients',
      withNodes([...nodes.slice(0, 4), { ...zalo('word'), config: {} }]),
    ],
    [
      'a non-finite position',
      withNodes([{ ...base[0], x: Infinity }, ...nodes.slice(1)]),
    ],
    [
      'a non-positive chain size',
      graph({ chains: [{ ...chain('evening', 'Chuỗi 18:00'), width: 0 }] }),
    ],
    [
      'a duplicate chain id',
      graph({
        chains: [chain('evening', 'Chuỗi 18:00'), chain('evening', 'Khác')],
      }),
    ],
  ])('rejects %s', (_label, input) => {
    expect(() => validateGraph(input, new Set())).toThrow(AutomationError);
  });

  it('rejects recipients that are not linked', () => {
    expect(
      invalidMessage(
        withNodes([
          ...nodes.slice(0, 4),
          { ...zalo('word'), config: { roles: [], accountIds: ['ghost'] } },
        ]),
      ),
    ).toContain('chưa liên kết Zalo');
  });
});

describe('timingChanged', () => {
  const record = { ...base[0], timingChangedAt: new Date() };

  it('is true when the weekdays of a chained card change', () => {
    const card = after('a', 'figures_random', 'p');
    const previous = { ...card, timingChangedAt: new Date() };
    expect(
      timingChanged(previous, after('a', 'figures_random', 'p', 0, [1, 2])),
    ).toBe(true);
    expect(timingChanged(previous, card)).toBe(false);
  });

  it('is true for a new card and a change of time or enabled', () => {
    expect(timingChanged(undefined, base[0])).toBe(true);
    expect(timingChanged(record, fixed('open', 'report_open', '06:00'))).toBe(
      true,
    );
    expect(timingChanged(record, { ...base[0], enabled: false })).toBe(true);
  });

  it('is false for a move or a config change', () => {
    expect(
      timingChanged(record, { ...base[0], x: 100, runOnFailure: true }),
    ).toBe(false);
  });
});

describe('dueAt', () => {
  it('is null when the weekday is excluded', () => {
    const node = fixed('f', 'figures_random', '17:00', [1, 2, 3, 4, 5, 6]);
    expect(dueAt(node, '2026-12-27', byId([node]), [])).toBeNull();
    expect(dueAt(node, '2026-12-28', byId([node]), [])).toEqual(
      vietnamDateTime('2026-12-28', '17:00'),
    );
  });

  it('adds the delay to the finish of the parent', () => {
    const parent = fixed('p', 'daily_word', '17:00');
    const child = after('c', 'zalo_word_link', 'p', 5);
    const finished = vietnamDateTime('2026-12-28', '17:02').toISOString();
    expect(
      dueAt(child, '2026-12-28', byId([parent, child]), [
        run('daily_word', 'ok', finished),
      ]),
    ).toEqual(vietnamDateTime('2026-12-28', '17:07'));
    expect(dueAt(child, '2026-12-28', byId([parent, child]), [])).toBeNull();
    expect(
      dueAt(child, '2026-12-28', byId([parent, child]), [
        run('daily_word', 'running', null),
      ]),
    ).toBeNull();
  });

  it('skips a chained card on weekdays it does not run', () => {
    const parent = fixed('p', 'report_lock', '17:00');
    const child = after('c', 'figures_random', 'p', 0, [1, 2, 3, 4, 5, 6]);
    const sunday = vietnamDateTime('2026-12-27', '17:00').toISOString();
    const monday = vietnamDateTime('2026-12-28', '17:00').toISOString();
    expect(
      dueAt(child, '2026-12-27', byId([parent, child]), [
        run('report_lock', 'ok', sunday, '2026-12-27'),
      ]),
    ).toBeNull();
    expect(
      dueAt(child, '2026-12-28', byId([parent, child]), [
        run('report_lock', 'ok', monday),
      ]),
    ).toEqual(vietnamDateTime('2026-12-28', '17:00'));
  });
});

describe('expectedAt', () => {
  it('waits for the not-before time after the parent finishes', () => {
    const nodes = [
      fixed('p', 'report_lock', '17:00'),
      after('a', 'figures_random', 'p', 5, allWeekdays, '17:30'),
    ];
    expect(expectedAt(nodes[1], '2026-12-28', byId(nodes), [])).toEqual(
      vietnamDateTime('2026-12-28', '17:30'),
    );
    const late = vietnamDateTime('2026-12-28', '17:40').toISOString();
    expect(
      dueAt(nodes[1], '2026-12-28', byId(nodes), [
        run('report_lock', 'ok', late),
      ]),
    ).toEqual(vietnamDateTime('2026-12-28', '17:45'));
    const early = vietnamDateTime('2026-12-28', '17:01').toISOString();
    expect(
      dueAt(nodes[1], '2026-12-28', byId(nodes), [
        run('report_lock', 'ok', early),
      ]),
    ).toEqual(vietnamDateTime('2026-12-28', '17:30'));
  });

  it('is null for a chained card on a day it does not run', () => {
    const nodes = [
      fixed('p', 'report_lock', '17:00'),
      after('a', 'figures_random', 'p', 0, [1, 2, 3, 4, 5, 6]),
    ];
    expect(expectedAt(nodes[1], '2026-12-27', byId(nodes), [])).toBeNull();
  });

  it('chains the delays when the parent has not finished', () => {
    const nodes = [
      fixed('p', 'figures_random', '17:00'),
      after('a', 'daily_word', 'p', 10),
      after('b', 'zalo_word_link', 'a', 5),
    ];
    expect(expectedAt(nodes[2], '2026-12-28', byId(nodes), [])).toEqual(
      vietnamDateTime('2026-12-28', '17:15'),
    );
  });
});

describe('decide', () => {
  const child = after('c', 'report_lock', 'p');
  it.each<[string, AutomationNode, AutomationRun | undefined, 'run' | 'skip']>([
    ['disabled', { ...base[0], enabled: false }, undefined, 'skip'],
    ['fixed enabled', base[0], undefined, 'run'],
    ['parent ok', child, run('figures_random', 'ok', 'x'), 'run'],
    ['parent error', child, run('figures_random', 'error', 'x'), 'skip'],
    ['parent skipped', child, run('figures_random', 'skipped', 'x'), 'skip'],
    [
      'parent error with runOnFailure',
      { ...child, runOnFailure: true },
      run('figures_random', 'error', 'x'),
      'run',
    ],
    [
      'disabled with runOnFailure',
      { ...child, runOnFailure: true, enabled: false },
      run('figures_random', 'ok', 'x'),
      'skip',
    ],
  ])('%s', (_label, node, parentRun, expected) => {
    expect(decide(node, parentRun)).toBe(expected);
  });
});

describe('nextWindowChange', () => {
  it('returns the lock time later today', () => {
    expect(
      nextWindowChange(base, [], vietnamDateTime('2026-12-28', '18:00')),
    ).toEqual(vietnamDateTime('2026-12-28', '18:30'));
  });

  it('returns the open time of tomorrow after the lock', () => {
    expect(
      nextWindowChange(base, [], vietnamDateTime('2026-12-28', '19:00')),
    ).toEqual(vietnamDateTime('2026-12-29', '05:00'));
  });

  it('ignores disabled cards and is null when nothing is planned', () => {
    const nodes = base.map((node) => ({ ...node, enabled: false }));
    expect(
      nextWindowChange(nodes, [], vietnamDateTime('2026-12-28', '19:00')),
    ).toBeNull();
  });
});

describe('orderNodes', () => {
  it('puts parents before children', () => {
    const nodes = [
      after('b', 'zalo_word_link', 'a'),
      after('a', 'daily_word', 'p'),
      fixed('p', 'figures_random', '17:00'),
    ];
    expect(orderNodes(nodes).map((node) => node.id)).toEqual(['p', 'a', 'b']);
  });
});
