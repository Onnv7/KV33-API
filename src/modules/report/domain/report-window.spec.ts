import { defaultWindow, windowState } from './report-window';

describe('windowState', () => {
  it('returns the stored state', () => {
    const nextChangeAt = new Date('2026-12-25T11:30:00.000Z');
    expect(
      windowState({
        ...defaultWindow,
        manualOpen: true,
        manualAt: new Date('2026-12-24T22:00:00.000Z'),
        nextChangeAt,
      }),
    ).toEqual({
      isOpen: true,
      manual: false,
      nextChangeAt: nextChangeAt.toISOString(),
      openTime: '05:00',
      lockTime: '18:30',
    });
  });

  it('reads the manual flag from the source', () => {
    expect(
      windowState({ ...defaultWindow, manualOpen: false, source: 'manual' }),
    ).toMatchObject({ isOpen: false, manual: true });
  });

  it('treats a missing state as locked', () => {
    expect(windowState(defaultWindow)).toMatchObject({
      isOpen: false,
      manual: false,
      nextChangeAt: null,
    });
  });
});
