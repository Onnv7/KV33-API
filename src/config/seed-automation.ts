import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import {
  allWeekdays,
  nodeTypes,
  type AutomationNode,
  type NodeType,
  type Timing,
} from '../modules/automation/domain/automation';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const VIETNAM_OFFSET = 7 * 60 * MINUTE;
const WINDOW_ID = 1;
const COLUMN_GAP = 260;
const ROW_GAP = 160;
const CHAIN_PADDING = 20;
const CHAIN_HEADER = 40;
const CHAIN_WIDTH = 320;
const CHAIN_HEIGHT = 160;
const CARD_WIDTH = 220;
const CARD_HEIGHT = 96;

type WindowRow = {
  open_time: string;
  lock_time: string;
  manual_open: number | boolean | null;
  manual_at: Date | string | null;
  source: string | null;
};
type LegacyWindow = {
  openTime: string;
  lockTime: string;
  manualOpen: boolean | null;
  manualAt: Date | null;
};

function timeOfDay(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours * 60 + minutes) * MINUTE;
}

function startOfVietnamDay(at: number) {
  return Math.floor((at + VIETNAM_OFFSET) / DAY) * DAY - VIETNAM_OFFSET;
}

function isScheduledOpen({ openTime, lockTime }: LegacyWindow, at: number) {
  const elapsed = at - startOfVietnamDay(at);
  return elapsed >= timeOfDay(openTime) && elapsed < timeOfDay(lockTime);
}

function nextBoundary({ openTime, lockTime }: LegacyWindow, at: number) {
  const day = startOfVietnamDay(at);
  const open = day + timeOfDay(openTime);
  const lock = day + timeOfDay(lockTime);
  return [open, lock].find((boundary) => boundary > at) ?? open + DAY;
}

export function legacyWindowOpen(settings: LegacyWindow, now: Date) {
  const at = now.getTime();
  const { manualOpen, manualAt } = settings;
  const manual =
    manualOpen !== null &&
    manualAt !== null &&
    at < nextBoundary(settings, manualAt.getTime());
  return manual ? manualOpen : isScheduledOpen(settings, at);
}

function weekdaysOf(value: unknown) {
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  const days = Array.isArray(parsed)
    ? parsed.filter((day): day is number => allWeekdays.includes(day as number))
    : [];
  return days.length ? [...new Set(days)].sort((a, b) => a - b) : allWeekdays;
}

function fixedNode(
  type: NodeType,
  time: string,
  weekdays: number[],
  enabled: boolean,
  row: number,
): AutomationNode {
  return {
    id: randomUUID(),
    type,
    chainId: null,
    enabled,
    runOnFailure: type === 'report_open' || type === 'report_lock',
    timing: { mode: 'fixed', time, weekdays },
    config: {},
    x: 0,
    y: row * ROW_GAP,
  };
}

async function first<T>(manager: EntityManager, sql: string) {
  const rows = await manager.query<T[]>(sql);
  return rows[0];
}

async function seedNodes(
  manager: EntityManager,
  window: WindowRow | undefined,
  now: Date,
) {
  const figures = await first<{ auto_time: string | null; weekdays: unknown }>(
    manager,
    'SELECT auto_time, weekdays FROM figures_random_settings ORDER BY id LIMIT 1',
  );
  const word = await first<{ auto_time: string | null }>(
    manager,
    'SELECT auto_time FROM daily_word_template ORDER BY id LIMIT 1',
  );
  const recipients = await manager.query<{ accountId: string }[]>(
    `SELECT DISTINCT link.accountId AS accountId
     FROM notify_reminder reminder
     INNER JOIN notify_link link ON link.id = reminder.linkId
     WHERE reminder.kind = 'word_report' AND reminder.enabled = 1
     ORDER BY link.accountId`,
  );
  const open = fixedNode(
    'report_open',
    window?.open_time ?? '05:00',
    allWeekdays,
    true,
    0,
  );
  const lock = fixedNode(
    'report_lock',
    window?.lock_time ?? '18:30',
    allWeekdays,
    true,
    1,
  );
  const random = fixedNode(
    'figures_random',
    figures?.auto_time ?? '17:00',
    weekdaysOf(figures?.weekdays),
    !!figures?.auto_time,
    2,
  );
  const daily = fixedNode(
    'daily_word',
    word?.auto_time ?? '18:00',
    allWeekdays,
    !!word?.auto_time,
    3,
  );
  const zalo: AutomationNode = {
    id: randomUUID(),
    type: 'zalo_word_link',
    chainId: null,
    enabled: recipients.length > 0,
    runOnFailure: false,
    timing: {
      mode: 'after',
      parentId: daily.id,
      delayMinutes: 0,
      weekdays: allWeekdays,
      notBefore: null,
    },
    config: {
      roles: [],
      accountIds: recipients.map((recipient) => recipient.accountId),
    },
    x: COLUMN_GAP,
    y: daily.y,
  };
  for (const node of [open, lock, random, daily, zalo])
    await manager.query(
      `INSERT INTO automation_node
         (id, type, enabled, run_on_failure, timing_changed_at, timing, config, x, y)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        node.id,
        node.type,
        node.enabled,
        node.runOnFailure,
        now,
        JSON.stringify(node.timing),
        JSON.stringify(node.config),
        node.x,
        node.y,
      ],
    );
}

async function seedWindow(
  manager: EntityManager,
  window: WindowRow | undefined,
  now: Date,
) {
  if (window?.source === 'manual') return;
  const legacy: LegacyWindow = {
    openTime: window?.open_time ?? '05:00',
    lockTime: window?.lock_time ?? '18:30',
    manualOpen:
      window?.manual_open === null || window?.manual_open === undefined
        ? null
        : Boolean(window.manual_open),
    manualAt: window?.manual_at ? new Date(window.manual_at) : null,
  };
  const isOpen = legacyWindowOpen(legacy, now);
  if (window) {
    await manager.query(
      `UPDATE report_window
       SET manual_open = ?, manual_at = ?, source = 'automation'
       WHERE id = ?`,
      [isOpen, now, WINDOW_ID],
    );
    return;
  }
  await manager.query(
    `INSERT INTO report_window
       (id, open_time, lock_time, manual_open, manual_at, source)
     VALUES (?, ?, ?, ?, ?, 'automation')`,
    [WINDOW_ID, legacy.openTime, legacy.lockTime, isOpen, now],
  );
}

type NodeRow = {
  id: string;
  type: NodeType;
  timing: unknown;
  x: number;
  y: number;
};
type ChainNode = {
  id: string;
  type: NodeType;
  timing: Timing;
  x: number;
  y: number;
};

function timingOf(value: unknown): Timing {
  return (typeof value === 'string' ? JSON.parse(value) : value) as Timing;
}

function rootOf(node: ChainNode, byId: Map<string, ChainNode>) {
  const seen = new Set<string>();
  let current: ChainNode | undefined = node;
  while (current && current.timing.mode === 'after' && !seen.has(current.id)) {
    seen.add(current.id);
    current = byId.get(current.timing.parentId);
  }
  return current?.timing.mode === 'fixed' ? current : undefined;
}

function chainName(root: ChainNode, used: Set<string>) {
  const base = `Chuỗi ${root.timing.mode === 'fixed' ? root.timing.time : ''}`;
  let name = base;
  for (let index = 2; used.has(name.toLocaleLowerCase('vi')); index += 1)
    name = `${base} (${index})`;
  used.add(name.toLocaleLowerCase('vi'));
  return name;
}

async function detach(manager: EntityManager, nodes: ChainNode[]) {
  for (const node of nodes) {
    node.timing = { mode: 'fixed', time: '07:00', weekdays: allWeekdays };
    await manager.query('UPDATE automation_node SET timing = ? WHERE id = ?', [
      JSON.stringify(node.timing),
      node.id,
    ]);
  }
}

async function chainNodes(
  manager: EntityManager,
  nodes: ChainNode[],
  now: Date,
) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const orphans = nodes.filter(
    (node) => node.timing.mode === 'after' && !byId.has(node.timing.parentId),
  );
  await detach(manager, orphans);
  await detach(
    manager,
    nodes.filter((node) => node.timing.mode === 'after' && !rootOf(node, byId)),
  );
  const groups = new Map<ChainNode, ChainNode[]>();
  for (const node of nodes) {
    if (node.timing.mode !== 'after') continue;
    const root = rootOf(node, byId);
    if (!root) continue;
    groups.set(root, [...(groups.get(root) ?? [root]), node]);
  }
  const used = new Set<string>();
  for (const [root, members] of groups) {
    const x = root.x - CHAIN_PADDING;
    const y = root.y - CHAIN_HEADER;
    const right = Math.max(...members.map((node) => node.x - x));
    const bottom = Math.max(...members.map((node) => node.y - y));
    const chainId = randomUUID();
    await manager.query(
      `INSERT INTO automation_chain (id, name, x, y, width, height, collapsed)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [
        chainId,
        chainName(root, used),
        x,
        y,
        Math.max(CHAIN_WIDTH, right + CARD_WIDTH + CHAIN_PADDING),
        Math.max(CHAIN_HEIGHT, bottom + CARD_HEIGHT + CHAIN_PADDING),
      ],
    );
    for (const node of members)
      await manager.query(
        'UPDATE automation_node SET chain_id = ?, x = ?, y = ? WHERE id = ?',
        [chainId, node.x - x, node.y - y, node.id],
      );
  }
  const types = new Set(nodes.map((node) => node.type));
  for (const type of nodeTypes.filter((item) => !types.has(item)))
    await manager.query(
      `INSERT INTO automation_node
         (id, type, chain_id, enabled, run_on_failure, timing_changed_at, timing, config, x, y)
       VALUES (?, ?, NULL, 0, ?, ?, ?, ?, 0, 0)`,
      [
        randomUUID(),
        type,
        type === 'report_open' || type === 'report_lock',
        now,
        JSON.stringify({ mode: 'fixed', time: '07:00', weekdays: allWeekdays }),
        JSON.stringify(
          type === 'zalo_word_link' ? { roles: [], accountIds: [] } : {},
        ),
      ],
    );
}

export async function migrateAutomationChains(
  dataSource: DataSource,
  now = new Date(),
) {
  const chains = await dataSource.query<unknown[]>(
    'SELECT 1 FROM automation_chain LIMIT 1',
  );
  if (chains.length) return;
  const rows = await dataSource.query<NodeRow[]>(
    'SELECT id, type, timing, x, y FROM automation_node',
  );
  const nodes = rows.map((row) => ({
    id: row.id,
    type: row.type,
    timing: timingOf(row.timing),
    x: Number(row.x),
    y: Number(row.y),
  }));
  const missing = nodeTypes.some(
    (type) => !nodes.some((node) => node.type === type),
  );
  if (!missing && !nodes.some((node) => node.timing.mode === 'after')) return;
  await dataSource.transaction((manager) => chainNodes(manager, nodes, now));
}

export async function seedAutomation(dataSource: DataSource, now = new Date()) {
  await seedFirstBoot(dataSource, now);
  await migrateAutomationChains(dataSource, now);
}

async function seedFirstBoot(dataSource: DataSource, now: Date) {
  const existing = await dataSource.query<unknown[]>(
    'SELECT 1 FROM automation_node LIMIT 1',
  );
  if (existing.length) return;
  await dataSource.transaction(async (manager) => {
    const window = await first<WindowRow>(
      manager,
      `SELECT open_time, lock_time, manual_open, manual_at, source
       FROM report_window WHERE id = ${WINDOW_ID}`,
    );
    await seedNodes(manager, window, now);
    await seedWindow(manager, window, now);
  });
}
