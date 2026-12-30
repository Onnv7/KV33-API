import { Role } from '../../../shared/domain/enums';
import {
  defaultReminders,
  isReminderDue,
  linkCodeStatus,
  parseCommand,
  renderList,
  renderTemplate,
  verifyWebhookSecret,
} from './notify-rules';
import {
  reminderKind,
  validateReminders,
  validateSettings,
} from './notify-settings';

describe('notify rules', () => {
  it('renders Vietnamese lists, repeated tags, and literal replacement values', () => {
    const list = renderList([
      { name: 'Cơ sở A', ward: 'Phường B', type: 'Kiểm tra' },
    ]);
    expect(list).toBe('- Cơ sở A (Phường B) · Kiểm tra');
    expect(renderList([])).toBe('Không có.');
    expect(
      renderTemplate('{ten} {ten}\n{lich_hom_nay}\n{unknown}', {
        ten: '$& {ngay}',
        ngay: '29/12/2026',
        lich_hom_nay: list,
      }),
    ).toBe('$& {ngay} $& {ngay}\n' + list + '\n{unknown}');
  });

  it.each([
    [' /LIENKET  012345 ', { name: 'lienket', args: ['012345'] }],
    ['/homnay', { name: 'homnay', args: [] }],
    ['/thu_2 a\nb', { name: 'thu_2', args: ['a', 'b'] }],
    ['chào /help', null],
    ['/', null],
  ])('parses %j', (input, expected) => {
    expect(parseCommand(input)).toEqual(expected);
  });

  it('uses Vietnam local dates and the inclusive 60-minute catch-up window', () => {
    const reminder = {
      kind: 'schedule',
      enabled: true,
      time: '06:30',
      daysBefore: 0,
    } as const;
    const due = (at: string, settings = reminder, sent: string | null = null) =>
      isReminderDue(settings, sent, new Date(at));
    expect(due('2026-12-28T23:29:00Z')).toBe(false);
    expect(due('2026-12-28T23:30:00Z')).toBe(true);
    expect(due('2026-12-29T00:30:00Z')).toBe(true);
    expect(due('2026-12-29T00:30:01Z')).toBe(false);
    expect(due('2026-12-29T00:31:00Z')).toBe(false);
    expect(due('2026-12-28T23:30:00Z', reminder, '2026-12-29')).toBe(false);
    expect(
      isReminderDue(
        { ...reminder, kind: 'word_report' },
        null,
        new Date('2026-12-28T23:30:00Z'),
      ),
    ).toBe(false);
    expect(
      isReminderDue(
        { ...reminder, enabled: false },
        null,
        new Date('2026-12-28T23:30:00Z'),
      ),
    ).toBe(false);
  });

  it('seeds role defaults and derives the pending time from report lock', () => {
    expect(defaultReminders(Role.INSPECTION_OFFICER, '18:20')).toEqual([
      { kind: 'schedule', enabled: true, time: '06:30', daysBefore: 0 },
      { kind: 'pending', enabled: true, time: '17:20', daysBefore: 0 },
      { kind: 'daily_stats', enabled: false, time: '18:00', daysBefore: 0 },
    ]);
    expect(defaultReminders(Role.INSPECTION_OFFICER, null)[1].time).toBe(
      '17:30',
    );
    expect(
      defaultReminders(Role.LEADER, null)
        .filter((item) => item.enabled)
        .map((item) => item.kind),
    ).toEqual(['daily_stats']);
    expect(defaultReminders(null, null).some((item) => item.enabled)).toBe(
      false,
    );
  });

  it('allows only unexpired codes and refuses both kinds of duplicate link', () => {
    const now = new Date('2026-12-29T00:00:00Z');
    const valid = { expiresAt: new Date(now.getTime() + 1) };
    expect(linkCodeStatus(null, now, false, false)).toBe('invalid');
    expect(linkCodeStatus({ expiresAt: now }, now, false, false)).toBe(
      'invalid',
    );
    expect(linkCodeStatus(valid, now, true, false)).toBe('account-linked');
    expect(linkCodeStatus(valid, now, false, true)).toBe('chat-linked');
    expect(linkCodeStatus(valid, now, false, false)).toBe('valid');
  });

  it('accepts only an exact secret for an enabled webhook', () => {
    const settings = {
      enabled: true,
      mode: 'webhook',
      webhookSecret: 'secret',
    } as const;
    expect(verifyWebhookSecret(settings, 'secret')).toBe(true);
    expect(verifyWebhookSecret(settings, 'Secret')).toBe(false);
    expect(verifyWebhookSecret(settings, 'short')).toBe(false);
    expect(verifyWebhookSecret({ ...settings, enabled: false }, 'secret')).toBe(
      false,
    );
    expect(
      verifyWebhookSecret({ ...settings, mode: 'polling' }, 'secret'),
    ).toBe(false);
    expect(verifyWebhookSecret({ ...settings, webhookSecret: '' }, '')).toBe(
      false,
    );
  });
});

describe('notify settings', () => {
  it('accepts word_report as a message template and rejects it as a link reminder', () => {
    expect(reminderKind('word_report')).toBe('word_report');
    expect(() =>
      validateReminders([
        { kind: 'word_report', enabled: true, time: '18:00', daysBefore: 0 },
      ]),
    ).toThrow();
  });

  it('validates and normalizes an HTTPS webhook base', () => {
    expect(
      validateSettings(
        {
          enabled: true,
          mode: 'webhook',
          webhookBaseUrl: ' https://bot.example/api/ ',
          token: ' abc ',
        },
        null,
      ),
    ).toEqual({
      enabled: true,
      mode: 'webhook',
      webhookBaseUrl: 'https://bot.example/api',
      token: 'abc',
    });
    expect(
      validateSettings({ enabled: true, mode: 'polling' }, 'saved').token,
    ).toBe('saved');
    expect(
      validateSettings({ enabled: false, mode: 'polling' }, null).token,
    ).toBeNull();
  });

  it.each([
    { enabled: true, mode: 'polling' },
    { enabled: 'false', mode: 'polling' },
    { enabled: false, mode: 'unknown' },
    { enabled: false, mode: 'polling', token: '' },
    { enabled: true, mode: 'polling', token: '../bad' },
    { enabled: false, mode: 'webhook' },
    { enabled: false, mode: 'webhook', webhookBaseUrl: 'http://bot.example' },
    {
      enabled: false,
      mode: 'webhook',
      webhookBaseUrl: 'https://user@bot.example',
    },
    {
      enabled: false,
      mode: 'webhook',
      webhookBaseUrl: 'https://bot.example?q=1',
    },
  ])('rejects invalid settings %j', (settings) => {
    expect(() => validateSettings(settings, null)).toThrow();
  });
});
