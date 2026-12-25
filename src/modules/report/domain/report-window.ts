const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const VIETNAM_OFFSET = 7 * 60 * MINUTE;

export type WindowTimes = { openTime: string; lockTime: string };
export type WindowSettings = WindowTimes & {
  manualOpen: boolean | null;
  manualAt: Date | null;
};

export const defaultWindow: WindowSettings = {
  openTime: '05:00',
  lockTime: '18:30',
  manualOpen: null,
  manualAt: null,
};

export function isValidWindow({ openTime, lockTime }: WindowTimes) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return time.test(openTime) && time.test(lockTime) && openTime < lockTime;
}

function timeOfDay(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours * 60 + minutes) * MINUTE;
}

function startOfVietnamDay(at: number) {
  return Math.floor((at + VIETNAM_OFFSET) / DAY) * DAY - VIETNAM_OFFSET;
}

function isScheduledOpen({ openTime, lockTime }: WindowTimes, at: number) {
  const elapsed = at - startOfVietnamDay(at);
  return elapsed >= timeOfDay(openTime) && elapsed < timeOfDay(lockTime);
}

function nextBoundary({ openTime, lockTime }: WindowTimes, at: number) {
  const day = startOfVietnamDay(at);
  const open = day + timeOfDay(openTime);
  const lock = day + timeOfDay(lockTime);
  return [open, lock].find((boundary) => boundary > at) ?? open + DAY;
}

export function windowState(settings: WindowSettings, now: Date) {
  const at = now.getTime();
  const { manualOpen, manualAt } = settings;
  const manual =
    manualOpen !== null &&
    manualAt !== null &&
    at < nextBoundary(settings, manualAt.getTime());
  const isOpen = manual ? manualOpen : isScheduledOpen(settings, at);

  let next = nextBoundary(settings, at);
  while (isScheduledOpen(settings, next) === isOpen)
    next = nextBoundary(settings, next);

  return {
    openTime: settings.openTime,
    lockTime: settings.lockTime,
    isOpen,
    manual,
    nextChangeAt: new Date(next).toISOString(),
  };
}
export type WindowState = ReturnType<typeof windowState>;
