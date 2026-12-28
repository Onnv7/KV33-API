import type { DateFormat } from './daily-word';

const vietnamDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const vietnamTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function dayInVietnam(at: Date) {
  return vietnamDay.format(at);
}

export function automaticReportDay(
  at: Date,
  autoTime: string | null,
  lastAutoRun: string | null,
) {
  const day = dayInVietnam(at);
  return autoTime && day !== lastAutoRun && vietnamTime.format(at) >= autoTime
    ? day
    : null;
}

export function isExpired(createdAt: Date, today: string) {
  return dayInVietnam(createdAt) < today;
}

export function isReportDate(date: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
  const instant = new Date(date);
  return (
    Number.isFinite(instant.getTime()) &&
    instant.toISOString().slice(0, 10) === date
  );
}

export function formatDate(date: string, format: DateFormat) {
  const day = new Date(date);
  if (format === 'previous') day.setUTCDate(day.getUTCDate() - 1);
  const [year, month, dateOfMonth] = day.toISOString().slice(0, 10).split('-');
  return format === 'long'
    ? `ngày ${dateOfMonth} tháng ${month} năm ${year}`
    : `${dateOfMonth}/${month}/${year}`;
}
