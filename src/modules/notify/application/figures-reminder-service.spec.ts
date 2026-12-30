import { Role } from '../../../shared/domain/enums';
import {
  validateFiguresReminder,
  hasFigures,
  type FiguresReminderSettings,
} from '../domain/figures-reminder';
import {
  FiguresReminderService,
  type FiguresReminderStore,
} from './figures-reminder-service';
import { initialSettings, type Link } from './notify-ports';

const wednesday = new Date('2026-12-30T10:00:30.000Z');
const saturday = new Date('2027-01-02T10:00:30.000Z');

function link(
  id: string,
  role: Role = Role.INSPECTION_OFFICER,
  active = true,
): Link {
  return {
    id: `link-${id}`,
    account: { id, name: id, username: id, role, active },
    chatId: `chat-${id}`,
    displayName: null,
    linkedAt: wednesday,
    reminders: [],
  };
}

function setup({
  settings = {},
  isOpen = true,
  botEnabled = true,
}: {
  settings?: Partial<FiguresReminderSettings>;
  isOpen?: boolean;
  botEnabled?: boolean;
} = {}) {
  const claimed = new Set<string>();
  const record = jest.fn().mockResolvedValue(undefined);
  const missingOfficers = jest.fn().mockResolvedValue([
    { id: 'missing', name: 'Cán bộ A' },
    { id: 'no-zalo', name: 'Cán bộ B' },
    { id: 'inactive', name: 'Cán bộ C' },
  ]);
  const store: FiguresReminderStore = {
    settings: () =>
      Promise.resolve({
        enabled: true,
        times: ['17:00'],
        skipWeekends: true,
        adminSummary: false,
        ...settings,
      }),
    save: () => Promise.resolve(),
    lastRun: () => Promise.resolve(null),
    record,
    claim: (day, time) => {
      const key = `${day} ${time}`;
      const fresh = !claimed.has(key);
      claimed.add(key);
      return Promise.resolve(fresh);
    },
    missingOfficers,
  };
  const send = jest.fn().mockResolvedValue(undefined);
  const create = () =>
    new FiguresReminderService(
      store,
      {
        settings: () =>
          Promise.resolve({
            ...initialSettings,
            enabled: botEnabled,
            token: 'token',
          }),
        links: () =>
          Promise.resolve([
            link('missing'),
            link('entered'),
            link('inactive', Role.INSPECTION_OFFICER, false),
            link('admin', Role.ADMIN),
          ]),
      },
      { send },
      () => Promise.resolve({ isOpen, lockTime: '18:30' }),
      'https://site.test',
      () => undefined,
    );
  return { service: create(), create, send, record, missingOfficers };
}

const chats = (send: jest.Mock) =>
  send.mock.calls.map((call: unknown[]) => call[1]);

describe('figures reminder', () => {
  it('messages only active linked officers who have not entered', async () => {
    const { service, send, missingOfficers, record } = setup();
    await service.tick(wednesday);
    expect(missingOfficers).toHaveBeenCalledWith('2026-12-30');
    expect(send.mock.calls).toEqual([
      [
        'token',
        'chat-missing',
        'missing',
        'figures_reminder',
        'Bạn chưa nhập Số liệu ngày 30/12/2026. Vui lòng nhập trước 18:30 tại https://site.test/dashboard/daily-report/figures',
      ],
    ]);
    expect(record).toHaveBeenCalledWith({
      at: wednesday,
      result: 'Thành công: đã gửi 1 tin',
    });
  });

  it('sends admins a summary of every officer still missing', async () => {
    const { service, send } = setup({ settings: { adminSummary: true } });
    await service.tick(wednesday);
    expect(chats(send)).toEqual(['chat-missing', 'chat-admin']);
    expect(send).toHaveBeenLastCalledWith(
      'token',
      'chat-admin',
      'admin',
      'figures_summary',
      'Số liệu ngày 30/12/2026: còn 3 cán bộ chưa nhập: Cán bộ A, Cán bộ B, Cán bộ C',
    );
  });

  it('tells admins when everyone has entered', async () => {
    const { service, send, missingOfficers } = setup({
      settings: { adminSummary: true },
    });
    missingOfficers.mockResolvedValue([]);
    await service.tick(wednesday);
    expect(chats(send)).toEqual(['chat-admin']);
    expect(send.mock.calls[0]).toContain('Số liệu ngày 30/12/2026: đã nhập đủ');
  });

  it('sends each slot once a day, also after a restart', async () => {
    const { service, create, send } = setup({
      settings: { times: ['16:00', '17:00'] },
    });
    await service.tick(new Date('2026-12-30T09:00:00.000Z'));
    await service.tick(wednesday);
    await service.tick(new Date('2026-12-30T10:01:00.000Z'));
    await create().tick(new Date('2026-12-30T10:02:00.000Z'));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('does nothing before the time or long after it', async () => {
    const { service, send } = setup();
    await service.tick(new Date('2026-12-30T09:59:00.000Z'));
    await service.tick(new Date('2026-12-30T11:01:00.000Z'));
    expect(send).not.toHaveBeenCalled();
  });

  it.each([{ settings: { enabled: false } }, { botEnabled: false }])(
    'stays silent with %j',
    async (options) => {
      const { service, send } = setup(options);
      await service.tick(wednesday);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('skips a locked report window, also for a manual run', async () => {
    const { service, send } = setup({ isOpen: false });
    await service.tick(wednesday);
    await expect(service.runNow(wednesday)).resolves.toEqual({
      sent: 0,
      failed: 0,
      skipped: 'locked',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('skips weekends only when asked to', async () => {
    const skipping = setup();
    await skipping.service.tick(saturday);
    expect(skipping.send).not.toHaveBeenCalled();
    const working = setup({ settings: { skipWeekends: false } });
    await working.service.tick(saturday);
    expect(working.send).toHaveBeenCalledTimes(1);
  });

  it('runs on demand and counts failures', async () => {
    const { service, send, record } = setup({
      settings: { enabled: false, adminSummary: true },
    });
    send.mockRejectedValueOnce(new Error('offline'));
    await expect(service.runNow(saturday)).resolves.toEqual({
      sent: 1,
      failed: 1,
      skipped: null,
    });
    expect(record).toHaveBeenCalledWith({
      at: saturday,
      result: 'Thất bại: lỗi 1/2 tin',
    });
  });

  it('refuses a manual run while the bot is off', async () => {
    const { service } = setup({ botEnabled: false });
    await expect(service.runNow(wednesday)).rejects.toThrow('Bot Zalo');
  });

  it('treats an entirely empty row as not entered', () => {
    expect(hasFigures(null)).toBe(false);
    expect(hasFigures({ a: null, b: ' ', c: [] })).toBe(false);
    expect(hasFigures({ a: 0 })).toBe(true);
  });

  it('validates and normalizes settings', () => {
    const valid = {
      enabled: true,
      times: ['17:00', '08:00', '17:00'],
      skipWeekends: true,
      adminSummary: false,
    };
    expect(validateFiguresReminder(valid).times).toEqual(['08:00', '17:00']);
    for (const change of [
      { times: [] },
      { times: ['24:00'] },
      { times: ['01:00', '02:00', '03:00', '04:00', '05:00'] },
      { times: '17:00' },
      { enabled: 'yes' },
    ]) {
      expect(() => validateFiguresReminder({ ...valid, ...change })).toThrow();
    }
  });
});
