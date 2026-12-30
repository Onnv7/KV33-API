import { randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import {
  allWeekdays,
  type AutomationNode,
  type NodeType,
} from '../modules/automation/domain/automation';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const VIETNAM_OFFSET = 7 * 60 * MINUTE;
const WINDOW_ID = 1;
const COLUMN_GAP = 260;
const ROW_GAP = 160;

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
    enabled: recipients.length > 0,
    runOnFailure: false,
    timing: { mode: 'after', parentId: daily.id, delayMinutes: 0 },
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

export async function seedAutomation(dataSource: DataSource, now = new Date()) {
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
