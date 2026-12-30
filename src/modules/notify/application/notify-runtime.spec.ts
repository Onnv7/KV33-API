import { Role } from '../../../shared/domain/enums';
import { NotifyError } from '../domain/notify-settings';
import {
  initialSettings,
  type ChannelSettings,
  type Link,
  type NotifyChannel,
  type NotifyData,
  type NotifyStore,
} from './notify-ports';
import { NotifyDelivery } from './notify-delivery';
import { NotifyRenderer } from './notify-renderer';
import { NotifyRuntime } from './notify-runtime';

const plain = { blocks: {}, period: 'today', mine: false };
const account = {
  id: 'account',
  name: 'Nguyễn Văn A',
  username: 'officer',
  role: Role.INSPECTION_OFFICER,
  active: true,
};
const link: Link = {
  id: 'link',
  account,
  chatId: 'chat',
  displayName: null,
  linkedAt: new Date(),
  reminders: [],
};

function update(text: string, id = 1) {
  return {
    update_id: id,
    message: {
      message_id: id,
      chat: { id: 'chat', chat_type: 'private' },
      text,
    },
  };
}

function runtime(mode: ChannelSettings['mode']) {
  const settings = {
    ...initialSettings,
    enabled: true,
    mode,
    token: 'token',
    webhookSecret: mode === 'webhook' ? 'secret' : null,
  };
  const accountLink = jest.fn().mockResolvedValue(link);
  const recordPoll = jest.fn().mockResolvedValue(undefined);
  const log = jest
    .fn<Promise<void>, Parameters<NotifyStore['log']>>()
    .mockResolvedValue(undefined);
  const commands = jest.fn().mockResolvedValue([
    {
      ...plain,
      id: '1',
      name: 'lich',
      enabled: true,
      description: 'Xem lịch',
      roles: [account.role],
      reply: 'Chào {ten}.',
    },
    {
      ...plain,
      id: '2',
      name: 'admin',
      enabled: true,
      description: 'Quản trị',
      roles: [Role.ADMIN],
      reply: 'Không xem được.',
    },
    {
      ...plain,
      id: '3',
      name: 'disabled',
      enabled: false,
      description: 'Lệnh tạm tắt',
      roles: [account.role],
      reply: '{ten}',
    },
  ]);
  const links = jest.fn().mockResolvedValue([link]);
  const store = {
    settings: jest.fn().mockResolvedValue(settings),
    links,
    templates: jest.fn().mockResolvedValue({
      word_report: '{ten} - {ngay} - {link_bao_cao_word}',
    }),
    linkByChat: accountLink,
    recordPoll,
    log,
    commands,
  } as unknown as NotifyStore;
  const poll = jest.fn();
  const send = jest
    .fn<Promise<void>, Parameters<NotifyChannel['send']>>()
    .mockResolvedValue(undefined);
  const channel = { poll, send } as unknown as NotifyChannel;
  const load = jest.fn().mockResolvedValue({
    sources: [
      { id: 'inspection', label: 'Kiểm tra', fields: [] },
      { id: 'penalty', label: 'Xử phạt', fields: [] },
      { id: 'outreach', label: 'Tuyên truyền', fields: [] },
      { id: 'figures', label: 'Số liệu ngày', fields: [] },
    ],
    rows: {
      inspection: [{ officerId: account.id }, { officerId: 'other' }],
      penalty: [],
      outreach: [],
      figures: [],
    },
  });
  const data = { load } as unknown as NotifyData;
  const renderer = new NotifyRenderer(data, 'https://example.test', 'secret');
  const delivery = new NotifyDelivery(store, channel);
  return {
    notify: new NotifyRuntime(
      store,
      channel,
      data,
      renderer,
      delivery,
      jest.fn(),
    ),
    accountLink,
    links,
    settings,
    commands,
    recordPoll,
    log,
    poll,
    send,
  };
}

it('rejects a wrong webhook secret, deduplicates messages, and filters help by enabled role', async () => {
  const { notify, send, log } = runtime('webhook');
  await notify.webhook('wrong', update('/help'));
  expect(send).not.toHaveBeenCalled();
  await Promise.all([
    notify.webhook('secret', update('/help')),
    notify.webhook('secret', update('/help')),
  ]);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(
    'token',
    'chat',
    expect.stringContaining('/lich · Xem lịch'),
  );
  expect(send).not.toHaveBeenCalledWith(
    'token',
    'chat',
    expect.stringContaining('/admin'),
  );
  expect(send).not.toHaveBeenCalledWith(
    'token',
    'chat',
    expect.stringContaining('/disabled'),
  );
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'help', ok: true, accountId: account.id }),
  );
});

it('uses the same commands while polling and records the greatest acknowledged offset', async () => {
  const { notify, poll, send, recordPoll, accountLink } = runtime('polling');
  poll.mockResolvedValueOnce([
    update('/lich', 4),
    update('/lich', 4),
    update('/admin', 2),
  ]);
  await notify.poll();
  expect(send).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenNthCalledWith(
    1,
    'token',
    'chat',
    'Chào Nguyễn Văn A.',
  );
  expect(send).toHaveBeenNthCalledWith(
    2,
    'token',
    'chat',
    'Gõ /help để xem các lệnh bot.',
  );
  expect(recordPoll).toHaveBeenCalledWith(
    expect.objectContaining({ mode: 'polling' }),
    expect.any(Date),
    5,
    null,
  );

  accountLink.mockResolvedValueOnce(null);
  poll.mockResolvedValueOnce([update('/lich', 5)]);
  await notify.poll();
  expect(send).toHaveBeenLastCalledWith(
    'token',
    'chat',
    expect.stringContaining('/lienket <mã>'),
  );
});

it.each([
  [false, 'Nguyễn Văn A: 2 lượt'],
  [true, 'Nguyễn Văn A: 1 lượt'],
])(
  'renders blocks for a command open to every role (mine %s)',
  async (mine, text) => {
    const target = runtime('webhook');
    target.commands.mockResolvedValue([
      {
        id: '4',
        name: 'dem',
        enabled: true,
        description: 'Đếm',
        roles: [],
        reply: '{ten}: {so_luot} lượt',
        blocks: {
          so_luot: {
            kind: 'count',
            source: 'inspection',
            filters: [],
            format: 'plain',
          },
        },
        period: 'today',
        mine,
      },
    ]);

    await target.notify.webhook('secret', update('/dem'));

    expect(target.send).toHaveBeenCalledWith('token', 'chat', text);
  },
);

describe('sendWordLink', () => {
  const report = { id: '2026-12-30__report.docx', reportDate: '2026-12-30' };
  const recipients = {
    roles: [account.role],
    accountIds: [account.id, 'selected'],
  };

  it('sends once to each active role or account match and logs the outcome', async () => {
    const { notify, links, send, log } = runtime('polling');
    links.mockResolvedValue([
      link,
      {
        ...link,
        chatId: 'selected-chat',
        account: { ...account, id: 'selected', role: Role.ADMIN },
      },
      { ...link, account: { ...account, id: 'inactive', active: false } },
      { ...link, account: { ...account, id: 'unselected', role: Role.ADMIN } },
    ]);
    send.mockRejectedValueOnce(new NotifyError('Delivery failed'));

    await expect(notify.sendWordLink(report, recipients)).resolves.toEqual({
      sent: 1,
      failed: 1,
    });
    expect(send.mock.calls.map(([, chatId]) => chatId)).toEqual([
      'chat',
      'selected-chat',
    ]);
    expect(send).toHaveBeenCalledWith(
      'token',
      'selected-chat',
      expect.stringContaining('30/12/2026 - https://example.test/'),
    );
    expect(log.mock.calls.map(([entry]) => entry)).toEqual([
      expect.objectContaining({
        accountId: account.id,
        kind: 'word_report',
        ok: false,
        error: 'Delivery failed',
      }),
      expect.objectContaining({
        accountId: 'selected',
        kind: 'word_report',
        ok: true,
      }),
    ]);
  });

  it('throws the first delivery error when all sends fail', async () => {
    const { notify, links, send } = runtime('polling');
    links.mockResolvedValue([
      link,
      {
        ...link,
        chatId: 'another-chat',
        account: { ...account, id: 'another' },
      },
    ]);
    const first = new NotifyError('First failure');
    send
      .mockRejectedValueOnce(first)
      .mockRejectedValueOnce(new NotifyError('Second failure'));

    await expect(notify.sendWordLink(report, recipients)).rejects.toBe(first);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([{ enabled: false }, { token: null }])(
    'throws when the bot cannot send (%j)',
    async (change) => {
      const { notify, settings, send } = runtime('polling');
      Object.assign(settings, change);

      await expect(notify.sendWordLink(report, recipients)).rejects.toThrow(
        'Bot Zalo đang tắt.',
      );
      expect(send).not.toHaveBeenCalled();
    },
  );
});
