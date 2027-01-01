import { Role } from '../../../shared/domain/enums';
import { dayInVietnam } from '../../daily-word/domain/calendar';

export const nodeTypes = [
  'figures_random',
  'report_open',
  'report_lock',
  'daily_word',
  'zalo_word_link',
] as const;
export type NodeType = (typeof nodeTypes)[number];

export type Timing =
  | { mode: 'fixed'; time: string; weekdays: number[] }
  | {
      mode: 'after';
      parentId: string;
      delayMinutes: number;
      weekdays: number[];
      notBefore: string | null;
    };

export type RecipientConfig = { roles: Role[]; accountIds: string[] };

export type AutomationChain = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed: boolean;
};

export type AutomationNode = {
  id: string;
  type: NodeType;
  chainId: string | null;
  enabled: boolean;
  runOnFailure: boolean;
  timing: Timing;
  config: RecipientConfig | Record<string, never>;
  x: number;
  y: number;
};

export type RunStatus = 'running' | 'ok' | 'error' | 'skipped';

export type AutomationRun = {
  type: NodeType;
  day: string;
  status: RunStatus;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
};

export type NodeRecord = AutomationNode & { timingChangedAt: Date };

export type LinkedAccount = { accountId: string; name: string; role: Role };

export type SystemJob = { name: string; schedule: string; description: string };

export type ReminderSummary = {
  kind: 'schedule' | 'pending' | 'daily_stats';
  label: string;
  enabledCount: number;
  times: string[];
  lastSentOn: string | null;
};

export const infoCardKeys = [
  'zalo_schedule',
  'zalo_pending',
  'zalo_daily_stats',
  'system_zalo_poll',
  'system_zalo_cleanup',
  'system_word_cleanup',
] as const;

export type InfoCardKey = (typeof infoCardKeys)[number];

export type InfoCardPlacement = {
  key: InfoCardKey;
  chainId: string | null;
  x: number;
  y: number;
};

export type InfoCard = InfoCardPlacement & {
  label: string;
  kind: 'reminder' | 'system';
  summary: string;
};

export type AutomationGraph = {
  chains: AutomationChain[];
  nodes: AutomationNode[];
  infoCards?: InfoCardPlacement[];
};

export type AutomationView = {
  chains: AutomationChain[];
  nodes: AutomationNode[];
  infoCards: InfoCard[];
  today: string;
  runs: AutomationRun[];
  expected: Partial<Record<NodeType, string | null>>;
  systemJobs: SystemJob[];
  reminders: ReminderSummary[];
  linkedAccounts: LinkedAccount[];
};

export class AutomationError extends Error {
  constructor(
    readonly reason: 'forbidden' | 'invalid',
    message: string,
  ) {
    super(message);
  }
}

export const nodeLabels: Record<NodeType, string> = {
  figures_random: 'Tạo số ngẫu nhiên',
  report_open: 'Mở báo cáo',
  report_lock: 'Khóa báo cáo',
  daily_word: 'Tạo báo cáo Word',
  zalo_word_link: 'Gửi link Word qua Zalo',
};

const pollJob: SystemJob = {
  name: 'Nhận tin Zalo',
  schedule: 'Mỗi 2 giây',
  description: 'Đọc tin nhắn mới gửi đến bot Zalo.',
};
const zaloCleanupJob: SystemJob = {
  name: 'Dọn dữ liệu Zalo',
  schedule: 'Mỗi phút',
  description: 'Xóa mã liên kết và nhật ký Zalo đã hết hạn.',
};
const wordCleanupJob: SystemJob = {
  name: 'Dọn báo cáo Word',
  schedule: 'Mỗi phút và khi khởi động',
  description: 'Xóa báo cáo Word đã hết hạn.',
};

export const systemJobs: SystemJob[] = [
  pollJob,
  zaloCleanupJob,
  wordCleanupJob,
  {
    name: 'Nhắc hẹn Zalo theo người',
    schedule: 'Mỗi phút, theo cài đặt từng người — Cấu hình Zalo',
    description: 'Gửi các nhắc hẹn mà từng người đã bật.',
  },
];

export const reminderLabels: Record<ReminderSummary['kind'], string> = {
  schedule: 'Nhắc lịch kiểm tra',
  pending: 'Nhắc chưa nhập báo cáo',
  daily_stats: 'Thống kê cuối ngày',
};

const reminderCardKinds: Partial<Record<InfoCardKey, ReminderSummary['kind']>> =
  {
    zalo_schedule: 'schedule',
    zalo_pending: 'pending',
    zalo_daily_stats: 'daily_stats',
  };

const systemCardJobs: Partial<Record<InfoCardKey, SystemJob>> = {
  system_zalo_poll: pollJob,
  system_zalo_cleanup: zaloCleanupJob,
  system_word_cleanup: wordCleanupJob,
};

function reminderSummary(reminder: ReminderSummary | undefined) {
  if (!reminder || reminder.enabledCount === 0) return 'Chưa ai bật';
  const people = `${reminder.enabledCount} người`;
  return reminder.times.length
    ? `${people} · ${reminder.times.join(', ')}`
    : people;
}

export function buildInfoCards(
  placements: InfoCardPlacement[],
  reminders: ReminderSummary[],
): InfoCard[] {
  return infoCardKeys.map((key) => {
    const placement = placements.find((item) => item.key === key);
    const position = {
      key,
      chainId: placement?.chainId ?? null,
      x: placement?.x ?? 0,
      y: placement?.y ?? 0,
    };
    const reminderKind = reminderCardKinds[key];
    if (reminderKind) {
      const reminder = reminders.find((item) => item.kind === reminderKind);
      return {
        ...position,
        label: reminder?.label ?? reminderLabels[reminderKind],
        kind: 'reminder',
        summary: reminderSummary(reminder),
      };
    }
    const job = systemCardJobs[key];
    return {
      ...position,
      label: job.name,
      kind: 'system',
      summary: job.schedule,
    };
  });
}

export const allWeekdays = [0, 1, 2, 3, 4, 5, 6];
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const maxDelay = 720;
const maxChainName = 60;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const roles = new Set<string>(Object.values(Role));

function invalid(message: string): never {
  throw new AutomationError('invalid', message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNodeType(value: unknown): value is NodeType {
  return nodeTypes.some((type) => type === value);
}

function strings(value: unknown, label: string) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string'))
    invalid(`${label} không hợp lệ.`);
  return [...new Set(value as string[])];
}

function parseWeekdays(weekdays: unknown, label: string) {
  if (
    !Array.isArray(weekdays) ||
    weekdays.length === 0 ||
    weekdays.some((day) => !allWeekdays.includes(day as number))
  )
    invalid(`Thẻ "${label}" cần chọn ít nhất một ngày trong tuần.`);
  return [...new Set(weekdays as number[])].sort((a, b) => a - b);
}

export function withWeekdays(timing: Timing): Timing {
  return timing.mode === 'after'
    ? {
        ...timing,
        weekdays: Array.isArray(timing.weekdays)
          ? timing.weekdays
          : allWeekdays,
        notBefore: timing.notBefore ?? null,
      }
    : timing;
}

function parseNotBefore(value: unknown, label: string) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !timePattern.test(value))
    invalid(`Thẻ "${label}" có giờ "không chạy trước" không hợp lệ.`);
  return value;
}

function parseTiming(value: unknown, label: string): Timing {
  if (!isRecord(value)) invalid(`Thẻ "${label}" thiếu cách hẹn giờ.`);
  if (value.mode === 'fixed') {
    if (typeof value.time !== 'string' || !timePattern.test(value.time))
      invalid(`Thẻ "${label}" có giờ chạy không hợp lệ.`);
    return {
      mode: 'fixed',
      time: value.time,
      weekdays: parseWeekdays(value.weekdays, label),
    };
  }
  if (value.mode === 'after') {
    if (typeof value.parentId !== 'string' || !value.parentId)
      invalid(`Thẻ "${label}" chưa nối với thẻ trước.`);
    const delay = value.delayMinutes;
    if (
      !Number.isInteger(delay) ||
      (delay as number) < 0 ||
      (delay as number) > maxDelay
    )
      invalid(
        `Thẻ "${label}" có thời gian chờ phải từ 0 đến ${maxDelay} phút.`,
      );
    return {
      mode: 'after',
      parentId: value.parentId,
      delayMinutes: delay as number,
      weekdays:
        value.weekdays === undefined
          ? allWeekdays
          : parseWeekdays(value.weekdays, label),
      notBefore: parseNotBefore(value.notBefore, label),
    };
  }
  invalid(`Thẻ "${label}" thiếu cách hẹn giờ.`);
}

function parseConfig(
  type: NodeType,
  value: unknown,
  enabled: boolean,
  accounts: Set<string>,
): AutomationNode['config'] {
  if (type !== 'zalo_word_link') return {};
  const label = nodeLabels[type];
  const config = isRecord(value) ? value : {};
  const nodeRoles = strings(
    config.roles ?? [],
    `Vai trò nhận của thẻ "${label}"`,
  );
  if (nodeRoles.some((role) => !roles.has(role)))
    invalid(`Vai trò nhận của thẻ "${label}" không hợp lệ.`);
  const accountIds = strings(
    config.accountIds ?? [],
    `Người nhận của thẻ "${label}"`,
  );
  if (accountIds.some((id) => !accounts.has(id)))
    invalid(`Thẻ "${label}" có người nhận chưa liên kết Zalo.`);
  if (enabled && nodeRoles.length === 0 && accountIds.length === 0)
    invalid(`Thẻ "${label}" cần ít nhất một người nhận.`);
  return { roles: nodeRoles as Role[], accountIds };
}

function parseNode(value: unknown, accounts: Set<string>): AutomationNode {
  if (!isRecord(value)) invalid('Thẻ không hợp lệ.');
  if (!isNodeType(value.type)) invalid('Loại thẻ không hợp lệ.');
  const type = value.type;
  const label = nodeLabels[type];
  if (typeof value.id !== 'string' || !value.id.trim() || value.id.length > 36)
    invalid(`Thẻ "${label}" thiếu mã.`);
  if (
    typeof value.enabled !== 'boolean' ||
    typeof value.runOnFailure !== 'boolean'
  )
    invalid(`Thẻ "${label}" không hợp lệ.`);
  if (!Number.isFinite(value.x) || !Number.isFinite(value.y))
    invalid(`Vị trí thẻ "${label}" không hợp lệ.`);
  const rawChainId = value.chainId ?? null;
  if (rawChainId !== null && typeof rawChainId !== 'string')
    invalid(`Thẻ "${label}" thuộc nhóm không tồn tại.`);
  const chainId = typeof rawChainId === 'string' ? rawChainId : null;
  return {
    id: value.id,
    type,
    chainId,
    enabled: value.enabled,
    runOnFailure: value.runOnFailure,
    timing: parseTiming(value.timing, label),
    config: parseConfig(type, value.config, value.enabled, accounts),
    x: value.x as number,
    y: value.y as number,
  };
}

function parseChain(value: unknown): AutomationChain {
  if (!isRecord(value)) invalid('Nhóm không hợp lệ.');
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  if (name.length < 1 || name.length > maxChainName)
    invalid(`Tên nhóm "${name}" không hợp lệ hoặc bị trùng.`);
  if (typeof value.id !== 'string' || !value.id.trim() || value.id.length > 36)
    invalid(`Nhóm "${name}" thiếu mã.`);
  if (
    [value.x, value.y, value.width, value.height].some(
      (item) => !Number.isFinite(item),
    ) ||
    (value.width as number) <= 0 ||
    (value.height as number) <= 0
  )
    invalid(`Vị trí nhóm "${name}" không hợp lệ.`);
  if (typeof value.collapsed !== 'boolean')
    invalid(`Nhóm "${name}" không hợp lệ.`);
  return {
    id: value.id,
    name,
    x: value.x as number,
    y: value.y as number,
    width: value.width as number,
    height: value.height as number,
    collapsed: value.collapsed,
  };
}

function parseChains(input: unknown) {
  if (!Array.isArray(input)) invalid('Sơ đồ không hợp lệ.');
  const chains = input.map(parseChain);
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const chain of chains) {
    const key = chain.name.toLocaleLowerCase('vi');
    if (names.has(key))
      invalid(`Tên nhóm "${chain.name}" không hợp lệ hoặc bị trùng.`);
    if (ids.has(chain.id)) invalid('Mã nhóm bị trùng.');
    names.add(key);
    ids.add(chain.id);
  }
  return chains;
}

function parseNodes(input: unknown, accounts: Set<string>) {
  if (!Array.isArray(input)) invalid('Sơ đồ không hợp lệ.');
  const nodes = input.map((value) => parseNode(value, accounts));
  const types = new Set<NodeType>();
  const ids = new Set<string>();
  for (const node of nodes) {
    if (types.has(node.type))
      invalid(`Sơ đồ chỉ được có một thẻ "${nodeLabels[node.type]}".`);
    if (ids.has(node.id)) invalid('Mã thẻ bị trùng.');
    types.add(node.type);
    ids.add(node.id);
  }
  for (const type of nodeTypes)
    if (!types.has(type)) invalid(`Thiếu thẻ "${nodeLabels[type]}".`);
  return nodes;
}

function isInfoCardKey(value: unknown): value is InfoCardKey {
  return infoCardKeys.some((key) => key === value);
}

export function parseInfoCards(
  input: unknown,
  chainIds: Set<string>,
): InfoCardPlacement[] {
  if (!Array.isArray(input)) invalid('Thẻ thông tin không hợp lệ.');
  const keys = new Set<InfoCardKey>();
  return input.map((value: unknown) => {
    if (!isRecord(value) || !isInfoCardKey(value.key))
      invalid('Thẻ thông tin không tồn tại.');
    const key = value.key;
    if (keys.has(key)) invalid('Thẻ thông tin bị trùng.');
    keys.add(key);
    const chainId = typeof value.chainId === 'string' ? value.chainId : null;
    if (
      (value.chainId ?? null) !== chainId ||
      (chainId !== null && !chainIds.has(chainId))
    )
      invalid('Thẻ thông tin thuộc nhóm không tồn tại.');
    if (!Number.isFinite(value.x) || !Number.isFinite(value.y))
      invalid('Vị trí thẻ thông tin không hợp lệ.');
    return { key, chainId, x: value.x as number, y: value.y as number };
  });
}

function checkChains(chains: AutomationChain[], nodes: AutomationNode[]) {
  const chainIds = new Set(chains.map((chain) => chain.id));
  for (const node of nodes) {
    const label = nodeLabels[node.type];
    if (node.chainId !== null && !chainIds.has(node.chainId))
      invalid(`Thẻ "${label}" thuộc nhóm không tồn tại.`);
    if (node.chainId === null && node.timing.mode !== 'fixed')
      invalid(`Thẻ "${label}" chạy riêng phải có giờ cụ thể.`);
  }
}

export function validateGraph(
  input: unknown,
  accounts: Set<string>,
): AutomationGraph {
  if (!isRecord(input)) invalid('Sơ đồ không hợp lệ.');
  const chains = parseChains(input.chains);
  const nodes = parseNodes(input.nodes, accounts);
  checkChains(chains, nodes);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (node.timing.mode !== 'after') continue;
    const label = nodeLabels[node.type];
    if (node.timing.parentId === node.id)
      invalid(`Thẻ "${label}" không được nối với chính nó.`);
    const parent = byId.get(node.timing.parentId);
    if (!parent) invalid(`Thẻ "${label}" nối với thẻ không tồn tại.`);
    if (parent.chainId !== node.chainId)
      invalid(`Thẻ "${label}" chỉ nối được với thẻ cùng nhóm.`);
    const seen = new Set([node.id]);
    let current = byId.get(node.timing.parentId);
    while (current) {
      if (seen.has(current.id))
        invalid(`Thẻ "${label}" nằm trong một vòng lặp.`);
      seen.add(current.id);
      current =
        current.timing.mode === 'after'
          ? byId.get(current.timing.parentId)
          : undefined;
    }
  }
  if (input.infoCards === undefined) return { chains, nodes };
  const chainIds = new Set(chains.map((chain) => chain.id));
  return {
    chains,
    nodes,
    infoCards: parseInfoCards(input.infoCards, chainIds),
  };
}

function sameDays(left: number[], right: number[]) {
  return (
    left.length === right.length &&
    left.every((day, index) => day === right[index])
  );
}

function sameTiming(left: Timing, right: Timing) {
  if (left.mode === 'fixed' && right.mode === 'fixed')
    return left.time === right.time && sameDays(left.weekdays, right.weekdays);
  if (left.mode === 'after' && right.mode === 'after')
    return (
      left.parentId === right.parentId &&
      left.delayMinutes === right.delayMinutes &&
      left.notBefore === right.notBefore &&
      sameDays(left.weekdays, right.weekdays)
    );
  return false;
}

export function timingChanged(
  previous: NodeRecord | undefined,
  next: AutomationNode,
) {
  return (
    !previous ||
    previous.enabled !== next.enabled ||
    !sameTiming(previous.timing, next.timing)
  );
}

export function orderNodes<T extends AutomationNode>(nodes: T[]): T[] {
  const ordered: T[] = [];
  const placed = new Set<string>();
  const ids = new Set(nodes.map((node) => node.id));
  let pending = nodes;
  while (pending.length) {
    const ready = pending.filter(
      (node) =>
        node.timing.mode === 'fixed' ||
        !ids.has(node.timing.parentId) ||
        placed.has(node.timing.parentId),
    );
    if (!ready.length) break;
    for (const node of ready) {
      ordered.push(node);
      placed.add(node.id);
    }
    pending = pending.filter((node) => !placed.has(node.id));
  }
  return ordered;
}

export function descendants(nodes: AutomationNode[], id: string) {
  const found: AutomationNode[] = [];
  const queue = [id];
  while (queue.length) {
    const parentId = queue.shift();
    for (const node of nodes)
      if (node.timing.mode === 'after' && node.timing.parentId === parentId) {
        found.push(node);
        queue.push(node.id);
      }
  }
  return found;
}

export function vietnamDateTime(day: string, time: string) {
  return new Date(`${day}T${time}:00.000+07:00`);
}

function weekdayOf(day: string) {
  return new Date(`${day}T00:00:00.000Z`).getUTCDay();
}

function addMinutes(at: Date, minutes: number) {
  return new Date(at.getTime() + minutes * MINUTE);
}

function runOf(runs: AutomationRun[], type: NodeType, day: string) {
  return runs.find((run) => run.type === type && run.day === day);
}

export function parentRun(
  node: AutomationNode,
  day: string,
  nodesById: Map<string, AutomationNode>,
  runs: AutomationRun[],
) {
  if (node.timing.mode !== 'after') return undefined;
  const parent = nodesById.get(node.timing.parentId);
  return parent ? runOf(runs, parent.type, day) : undefined;
}

function runsOn(timing: Timing, day: string) {
  return timing.weekdays.includes(weekdayOf(day));
}

function notBefore(timing: Timing & { mode: 'after' }, day: string, at: Date) {
  if (!timing.notBefore) return at;
  const earliest = vietnamDateTime(day, timing.notBefore);
  return at > earliest ? at : earliest;
}

function fixedAt(timing: Timing & { mode: 'fixed' }, day: string) {
  return timing.weekdays.includes(weekdayOf(day))
    ? vietnamDateTime(day, timing.time)
    : null;
}

export function dueAt(
  node: AutomationNode,
  day: string,
  nodesById: Map<string, AutomationNode>,
  runs: AutomationRun[],
): Date | null {
  if (node.timing.mode === 'fixed') return fixedAt(node.timing, day);
  if (!runsOn(node.timing, day)) return null;
  const finishedAt = parentRun(node, day, nodesById, runs)?.finishedAt;
  return finishedAt
    ? notBefore(
        node.timing,
        day,
        addMinutes(new Date(finishedAt), node.timing.delayMinutes),
      )
    : null;
}

export function expectedAt(
  node: AutomationNode,
  day: string,
  nodesById: Map<string, AutomationNode>,
  runs: AutomationRun[],
  visited = new Set<string>(),
): Date | null {
  if (node.timing.mode === 'fixed') return fixedAt(node.timing, day);
  if (!runsOn(node.timing, day)) return null;
  const due = dueAt(node, day, nodesById, runs);
  if (due) return due;
  const parent = nodesById.get(node.timing.parentId);
  if (!parent || visited.has(node.id)) return null;
  visited.add(node.id);
  const parentAt = expectedAt(parent, day, nodesById, runs, visited);
  return parentAt
    ? notBefore(
        node.timing,
        day,
        addMinutes(parentAt, node.timing.delayMinutes),
      )
    : null;
}

export function decide(
  node: AutomationNode,
  parentRun: AutomationRun | undefined,
): 'run' | 'skip' {
  if (!node.enabled) return 'skip';
  if (
    node.timing.mode === 'after' &&
    parentRun &&
    (parentRun.status === 'error' || parentRun.status === 'skipped') &&
    !node.runOnFailure
  )
    return 'skip';
  return 'run';
}

export function nextWindowChange(
  nodes: AutomationNode[],
  runs: AutomationRun[],
  now: Date,
): Date | null {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const windowNodes = nodes.filter(
    (node) =>
      node.enabled &&
      (node.type === 'report_open' || node.type === 'report_lock'),
  );
  const today = dayInVietnam(now);
  let next: Date | null = null;
  for (let offset = 0; offset <= 7; offset++) {
    const day = dayInVietnam(new Date(now.getTime() + offset * DAY));
    const dayRuns = day === today ? runs : [];
    for (const node of windowNodes) {
      const at = expectedAt(node, day, nodesById, dayRuns);
      if (at && at > now && (!next || at < next)) next = at;
    }
    if (next) return next;
  }
  return next;
}

export function publicNode(node: NodeRecord | AutomationNode): AutomationNode {
  const { id, type, chainId, enabled, runOnFailure, timing, config, x, y } =
    node;
  return { id, type, chainId, enabled, runOnFailure, timing, config, x, y };
}
