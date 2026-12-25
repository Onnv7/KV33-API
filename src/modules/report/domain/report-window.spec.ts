import { defaultWindow, isValidWindow, windowState } from './report-window';

const at = (time: string, day = '2026-12-25') =>
  new Date(`${day}T${time}:00+07:00`);
const manual = (manualOpen: boolean, manualAt: Date) => ({
  ...defaultWindow,
  manualOpen,
  manualAt,
});

describe('windowState', () => {
  it.each([
    ['00:00', false, at('05:00')],
    ['04:59', false, at('05:00')],
    ['05:00', true, at('18:30')],
    ['18:29', true, at('18:30')],
    ['18:30', false, at('05:00', '2026-12-26')],
    ['23:59', false, at('05:00', '2026-12-26')],
  ])('at %s Vietnam time open is %s', (time, isOpen, next) => {
    expect(windowState(defaultWindow, at(time))).toMatchObject({
      isOpen,
      manual: false,
      nextChangeAt: next.toISOString(),
    });
  });

  it('keeps a manual opening until the usual lock of the next day', () => {
    const settings = manual(true, at('20:00'));
    expect(windowState(settings, at('23:00'))).toMatchObject({
      isOpen: true,
      manual: true,
      nextChangeAt: at('18:30', '2026-12-26').toISOString(),
    });
    expect(windowState(settings, at('06:00', '2026-12-26'))).toMatchObject({
      isOpen: true,
      manual: false,
    });
    expect(windowState(settings, at('18:30', '2026-12-26')).isOpen).toBe(false);
  });

  it('keeps a manual lock until the next morning', () => {
    const settings = manual(false, at('10:00', '2026-12-31'));
    expect(windowState(settings, at('12:00', '2026-12-31'))).toMatchObject({
      isOpen: false,
      nextChangeAt: at('05:00', '2027-01-01').toISOString(),
    });
    expect(windowState(settings, at('05:00', '2027-01-01')).isOpen).toBe(true);
  });
});

describe('isValidWindow', () => {
  it.each([
    ['05:00', '18:30', true],
    ['00:00', '23:59', true],
    ['18:30', '05:00', false],
    ['05:00', '05:00', false],
    ['5:00', '18:30', false],
    ['05:00', '24:00', false],
  ])('%s to %s is %s', (openTime, lockTime, valid) => {
    expect(isValidWindow({ openTime, lockTime })).toBe(valid);
  });
});
