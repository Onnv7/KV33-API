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
  validateNodes,
  vietnamDateTime,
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
): AutomationNode => ({
  ...fixed(id, type, '00:00'),
  timing: { mode: 'after', parentId, delayMinutes },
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

const invalidMessage = (input: unknown, accounts = new Set<string>()) => {
  try {
    validateNodes(input, accounts);
  } catch (error) {
    expect(error).toBeInstanceOf(AutomationError);
    return (error as AutomationError).message;
  }
  throw new Error('expected validation to fail');
};

describe('validateNodes', () => {
  it('accepts a valid diagram and normalizes it', () => {
    const zalo = {
      ...after('zalo', 'zalo_word_link', 'word'),
      config: { roles: [Role.LEADER], accountIds: ['a1'], extra: 1 },
    };
    const nodes = validateNodes(
      [...base, fixed('word', 'daily_word', '18:00', [3, 1, 1]), zalo],
      new Set(['a1']),
    );
    expect(nodes[2].timing).toEqual({
      mode: 'fixed',
      time: '18:00',
      weekdays: [1, 3],
    });
    expect(nodes[3].config).toEqual({
      roles: [Role.LEADER],
      accountIds: ['a1'],
    });
  });

  it('rejects a cycle A to B to A', () => {
    expect(
      invalidMessage([
        ...base,
        after('a', 'figures_random', 'b'),
        after('b', 'daily_word', 'a'),
      ]),
    ).toContain('vòng lặp');
  });

  it('rejects a diagram without the lock card', () => {
    expect(invalidMessage([base[0]])).toContain('Khóa báo cáo');
  });

  it.each([
    ['a duplicate type', [...base, fixed('x', 'report_open', '06:00')]],
    ['an unknown type', [...base, { ...base[0], id: 'x', type: 'other' }]],
    ['a bad time', [fixed('open', 'report_open', '25:00'), base[1]]],
    ['empty weekdays', [fixed('open', 'report_open', '05:00', []), base[1]]],
    [
      'a weekday out of range',
      [fixed('open', 'report_open', '05:00', [7]), base[1]],
    ],
    ['a missing parent', [...base, after('w', 'daily_word', 'none')]],
    ['a self parent', [...base, after('w', 'daily_word', 'w')]],
    ['a delay over 720', [...base, after('w', 'daily_word', 'open', 721)]],
    ['a fractional delay', [...base, after('w', 'daily_word', 'open', 1.5)]],
    [
      'a zalo card without recipients',
      [...base, after('z', 'zalo_word_link', 'open')],
    ],
    ['a non-finite position', [{ ...base[0], x: Infinity }, base[1]]],
  ])('rejects %s', (_label, input) => {
    expect(() => validateNodes(input, new Set())).toThrow(AutomationError);
  });

  it('rejects recipients that are not linked', () => {
    expect(
      invalidMessage([
        ...base,
        {
          ...after('z', 'zalo_word_link', 'open'),
          config: { roles: [], accountIds: ['ghost'] },
        },
      ]),
    ).toContain('chưa liên kết Zalo');
  });
});

describe('timingChanged', () => {
  const record = { ...base[0], timingChangedAt: new Date() };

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
});

describe('expectedAt', () => {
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
