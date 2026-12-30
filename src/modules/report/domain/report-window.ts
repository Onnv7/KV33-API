export type WindowTimes = { openTime: string; lockTime: string };
export type WindowSource = 'automation' | 'manual';
export type WindowSettings = WindowTimes & {
  manualOpen: boolean | null;
  manualAt: Date | null;
  source: WindowSource;
  nextChangeAt: Date | null;
};

export const defaultWindow: WindowSettings = {
  openTime: '05:00',
  lockTime: '18:30',
  manualOpen: null,
  manualAt: null,
  source: 'automation',
  nextChangeAt: null,
};

export function windowState(settings: WindowSettings) {
  return {
    isOpen: settings.manualOpen ?? false,
    manual: settings.source === 'manual',
    nextChangeAt: settings.nextChangeAt?.toISOString() ?? null,
    openTime: settings.openTime,
    lockTime: settings.lockTime,
  };
}
export type WindowState = ReturnType<typeof windowState>;
