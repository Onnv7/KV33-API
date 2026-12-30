import { timingSafeEqual } from 'node:crypto';
import { Role } from '../../../shared/domain/enums';
import { dayInVietnam } from '../../daily-word/domain/calendar';
import {
  reminderKinds,
  tags,
  type Period,
  type ReceiveMode,
  type Reminder,
  type Tag,
} from './notify';

export const vietnamTimeZone = 'Asia/Ho_Chi_Minh';
const vietnamOffset = 7 * 60 * 60 * 1000;
const minute = 60 * 1000;

export const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const emptyList = 'Không có.';

export function vietnamClock(at: Date) {
  const local = new Date(at.getTime() + vietnamOffset).toISOString();
  return {
    day: local.slice(0, 10),
    time: local.slice(11, 16),
    elapsed: local.slice(11, 23),
  };
}

export function addDays(day: string, days: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekOf(day: string) {
  const weekday = (new Date(day).getUTCDay() + 6) % 7;
  return { from: addDays(day, -weekday), to: addDays(day, 6 - weekday) };
}

export function periodRange(period: Period, at: Date) {
  const day = dayInVietnam(at);
  switch (period) {
    case 'today':
      return { from: day, to: day };
    case 'yesterday': {
      const previous = addDays(day, -1);
      return { from: previous, to: previous };
    }
    case 'this_week':
      return { from: weekOf(day).from, to: day };
    case 'this_month':
      return { from: `${day.slice(0, 7)}-01`, to: day };
  }
}

export function renderList(
  rows: { name: string; ward: string | null; type: string }[],
) {
  return (
    rows
      .map(
        ({ name, ward, type }) =>
          `- ${name}${ward ? ` (${ward})` : ''} · ${type}`,
      )
      .join('\n') || emptyList
  );
}

export function templateTags(text: string): Set<Tag> {
  return new Set(
    Array.from(text.matchAll(/\{([a-z_]+)\}/g), ([, tag]) => tag).filter(
      (tag): tag is Tag => Object.hasOwn(tags, tag),
    ),
  );
}

export function renderTemplate(
  text: string,
  values: Partial<Record<string, string>>,
) {
  return text.replace(/\{([a-z0-9_]+)\}/g, (match: string, key: string) =>
    Object.hasOwn(values, key) ? (values[key] ?? match) : match,
  );
}

export function parseCommand(text: string) {
  const [first, ...args] = text.trim().split(/\s+/);
  if (!/^\/[a-z0-9_]+$/i.test(first)) return null;
  return { name: first.slice(1).toLowerCase(), args };
}

export function isReminderDue(
  reminder: Reminder,
  lastSentOn: string | null,
  at: Date,
) {
  const { day, elapsed } = vietnamClock(at);
  if (
    !reminder.enabled ||
    reminder.kind === 'word_report' ||
    lastSentOn === day
  )
    return false;
  const lag =
    Date.parse(`${day}T${elapsed}Z`) -
    Date.parse(`${day}T${reminder.time}:00.000Z`);
  return lag >= 0 && lag <= 60 * minute;
}

export function defaultReminders(
  role: Role | null,
  lockTime: string | null,
): Reminder[] {
  const officer = role === Role.INSPECTION_OFFICER;
  const leader =
    role === Role.ADMIN || role === Role.DEPUTY || role === Role.LEADER;
  const pendingTime =
    lockTime && timePattern.test(lockTime)
      ? new Date(Date.parse(`1970-01-02T${lockTime}:00Z`) - 60 * minute)
          .toISOString()
          .slice(11, 16)
      : '17:30';
  const times = {
    schedule: '06:30',
    pending: pendingTime,
    daily_stats: '18:00',
    word_report: '18:00',
  };
  return reminderKinds.map((kind) => ({
    kind,
    enabled: kind === 'schedule' || kind === 'pending' ? officer : leader,
    time: times[kind],
    daysBefore: 0,
  }));
}

export function linkCodeStatus(
  code: { expiresAt: Date } | null,
  now: Date,
  accountLinked: boolean,
  chatLinked: boolean,
) {
  if (!code || code.expiresAt <= now) return 'invalid';
  if (accountLinked) return 'account-linked';
  if (chatLinked) return 'chat-linked';
  return 'valid';
}

export function verifyWebhookSecret(
  settings: {
    enabled: boolean;
    mode: ReceiveMode;
    webhookSecret: string | null;
  },
  secret: string,
) {
  if (
    !settings.enabled ||
    settings.mode !== 'webhook' ||
    !settings.webhookSecret
  )
    return false;
  const expected = Buffer.from(settings.webhookSecret);
  const actual = Buffer.from(secret);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
