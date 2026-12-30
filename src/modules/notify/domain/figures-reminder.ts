import { timePattern, vietnamClock } from './notify-rules';
import { NotifyError, objectOf } from './notify-settings';

export const maxReminderTimes = 4;
const catchUpMinutes = 60;

export type FiguresReminderSettings = {
  enabled: boolean;
  times: string[];
  skipWeekends: boolean;
  adminSummary: boolean;
};

export type FiguresReminderRun = { at: Date; result: string };

export const defaultFiguresReminder: FiguresReminderSettings = {
  enabled: false,
  times: ['17:00'],
  skipWeekends: true,
  adminSummary: false,
};

export function validateFiguresReminder(
  body: unknown,
): FiguresReminderSettings {
  const { enabled, times, skipWeekends, adminSummary } = objectOf(body);
  if (
    typeof enabled !== 'boolean' ||
    typeof skipWeekends !== 'boolean' ||
    typeof adminSummary !== 'boolean'
  ) {
    throw new NotifyError('Cài đặt nhắc nhập số liệu ngày không hợp lệ.');
  }
  if (
    !Array.isArray(times) ||
    times.length > maxReminderTimes ||
    !times.every(
      (time: unknown): time is string =>
        typeof time === 'string' && timePattern.test(time),
    )
  ) {
    throw new NotifyError(
      `Chọn tối đa ${maxReminderTimes} giờ nhắc theo định dạng HH:mm.`,
    );
  }
  const unique = [...new Set(times)].sort();
  if (enabled && !unique.length)
    throw new NotifyError('Thêm ít nhất một giờ nhắc trước khi bật.');
  return { enabled, times: unique, skipWeekends, adminSummary };
}

export function dueReminderTimes(times: string[], at: Date) {
  const { day, elapsed } = vietnamClock(at);
  const now = Date.parse(`${day}T${elapsed}Z`);
  return times.filter((time) => {
    const lag = (now - Date.parse(`${day}T${time}:00.000Z`)) / 60_000;
    return lag >= 0 && lag <= catchUpMinutes;
  });
}

export function isWeekend(day: string) {
  return [0, 6].includes(new Date(day).getUTCDay());
}

export function hasFigures(values: Record<string, unknown> | null) {
  return Object.values(values ?? {}).some(
    (value) =>
      value !== null &&
      value !== undefined &&
      !(typeof value === 'string' && !value.trim()) &&
      !(Array.isArray(value) && !value.length),
  );
}

export function displayDay(day: string) {
  return day.split('-').reverse().join('/');
}

export function officerMessage(day: string, lockTime: string, url: string) {
  return `Bạn chưa nhập Số liệu ngày ${displayDay(day)}. Vui lòng nhập trước ${lockTime} tại ${url}/dashboard/daily-report/figures`;
}

export function summaryMessage(day: string, names: string[]) {
  const detail = names.length
    ? `còn ${names.length} cán bộ chưa nhập: ${names.join(', ')}`
    : 'đã nhập đủ';
  return `Số liệu ngày ${displayDay(day)}: ${detail}`;
}
