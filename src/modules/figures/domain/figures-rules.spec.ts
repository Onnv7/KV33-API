import { AccountStatus, Role } from '../../../shared/domain/enums';
import {
  canReadFigures,
  canWriteFigures,
  figuresBatchFailure,
  figuresWriteFailure,
  validFiguresOfficer,
} from './figures-rules';

const today = '2026-12-28';
const yesterday = '2026-12-27';
const open = { today, isOpen: true };
const closed = { today, isOpen: false };
const admin = { id: 'admin', role: Role.ADMIN };
const inspector = { id: 'officer', role: Role.INSPECTION_OFFICER };

describe('daily figures rules', () => {
  it.each([
    [Role.ADMIN, true, true],
    [Role.INSPECTION_OFFICER, true, true],
    [Role.FIREFIGHTING_OFFICER, true, true],
    [Role.LEADER, true, false],
    [Role.DEPUTY, true, false],
    [null, false, false],
  ])('checks reader and writer access for %s', (role, read, write) => {
    const actor = { id: 'actor', role };
    expect(canReadFigures(actor)).toBe(read);
    expect(canWriteFigures(actor)).toBe(write);
  });

  it.each([Role.INSPECTION_OFFICER, Role.FIREFIGHTING_OFFICER])(
    'allows %s to write only their own row today while open',
    (role) => {
      const actor = { ...inspector, role };
      expect(figuresWriteFailure(actor, today, open, actor.id)).toBeNull();
      expect(figuresWriteFailure(actor, today, closed, actor.id)).toBe(
        'locked',
      );
      expect(figuresWriteFailure(actor, yesterday, open, actor.id)).toBe(
        'locked',
      );
      expect(figuresWriteFailure(actor, today, closed, 'other')).toBe(
        'forbidden',
      );
      expect(figuresWriteFailure(actor, today, open, null)).toBe('forbidden');
    },
  );

  it('allows admin writes on today and past days while closed', () => {
    expect(figuresWriteFailure(admin, today, closed, 'other')).toBeNull();
    expect(figuresWriteFailure(admin, yesterday, closed, 'other')).toBeNull();
  });

  it.each(['2026-12-29', '2026-02-29', '2026-12-2', '', undefined])(
    'rejects invalid or future day %s',
    (day) => {
      expect(figuresWriteFailure(admin, day, open, 'other')).toBe('invalid');
      expect(figuresWriteFailure(inspector, day, open, inspector.id)).toBe(
        'invalid',
      );
    },
  );

  it('requires active accounts with a writer role', () => {
    for (const role of [
      Role.ADMIN,
      Role.INSPECTION_OFFICER,
      Role.FIREFIGHTING_OFFICER,
    ]) {
      expect(validFiguresOfficer({ role, status: AccountStatus.ACTIVE })).toBe(
        true,
      );
      expect(
        validFiguresOfficer({ role, status: AccountStatus.INACTIVE }),
      ).toBe(false);
    }
    for (const role of [Role.LEADER, Role.DEPUTY, null]) {
      expect(validFiguresOfficer({ role, status: AccountStatus.ACTIVE })).toBe(
        false,
      );
    }
    expect(validFiguresOfficer(null)).toBe(false);
  });

  it('rejects duplicate officer IDs within or across the two lists', () => {
    const row = { officerId: 'officer', customValues: {} };
    for (const input of [
      { rows: [row, row], removed: [] },
      { rows: [row], removed: ['officer'] },
      { rows: [], removed: ['officer', 'OFFICER'] },
    ]) {
      expect(figuresBatchFailure(admin, today, open, input)).toBe('invalid');
    }
    expect(
      figuresBatchFailure(admin, today, open, {
        rows: [row],
        removed: ['other'],
      }),
    ).toBeNull();
  });

  it('rejects malformed batches and checks permission on IDs without a row', () => {
    expect(figuresBatchFailure(admin, today, open, {})).toBe('invalid');
    expect(
      figuresBatchFailure(admin, today, open, { rows: [null], removed: [] }),
    ).toBe('invalid');
    expect(
      figuresBatchFailure(admin, today, open, { rows: [], removed: [' '] }),
    ).toBe('invalid');
    expect(
      figuresBatchFailure(inspector, yesterday, closed, {
        rows: [],
        removed: ['other'],
      }),
    ).toBe('forbidden');
    expect(
      figuresBatchFailure(inspector, yesterday, closed, {
        rows: [],
        removed: [],
      }),
    ).toBe('locked');
  });
});
