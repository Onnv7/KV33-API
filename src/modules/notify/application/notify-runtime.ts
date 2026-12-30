import type { Role } from '../../../shared/domain/enums';
import { NotifyError } from '../domain/notify-settings';
import {
  defaultTemplates,
  linkInstruction,
  systemCommands,
  type Command,
} from '../domain/notify';
import {
  isReminderDue,
  parseCommand,
  verifyWebhookSecret,
  vietnamClock,
} from '../domain/notify-rules';
import {
  updateOffset,
  zaloMessage,
  type ZaloMessage,
} from '../domain/zalo-update';
import type {
  Account,
  ChannelSettings,
  NotifyChannel,
  NotifyData,
  NotifyStore,
  ReminderJob,
} from './notify-ports';
import { deliveryError, NotifyDelivery } from './notify-delivery';
import { NotifyRenderer } from './notify-renderer';
import { logRetention } from './notify-service';

const messageLifetime = 24 * 60 * 60 * 1000;
const linkAttemptWindow = 10 * 60 * 1000;

function allowed(command: Command, account: Account) {
  return (
    command.enabled &&
    (command.system ||
      (account.role &&
        (!command.roles.length || command.roles.includes(account.role))))
  );
}

function ready(
  settings: ChannelSettings,
  mode: ChannelSettings['mode'],
): settings is ChannelSettings & { token: string } {
  return settings.enabled && !!settings.token && settings.mode === mode;
}

export class NotifyRuntime {
  private readonly seen = new Map<string, number>();
  private readonly linkAttempts = new Map<
    string,
    { count: number; expiresAt: number }
  >();

  constructor(
    private readonly store: NotifyStore,
    private readonly channel: NotifyChannel,
    private readonly data: NotifyData,
    private readonly renderer: NotifyRenderer,
    private readonly delivery: NotifyDelivery,
    private readonly reportError: (message: string) => void,
  ) {}

  async webhook(secret: string, body: unknown) {
    const settings = await this.store.settings();
    if (!ready(settings, 'webhook') || !verifyWebhookSecret(settings, secret))
      return;
    await this.receive(settings, body);
  }

  async poll() {
    const settings = await this.store.settings();
    if (!ready(settings, 'polling')) return;
    const at = new Date();
    let offset = settings.pollOffset;
    let error: string | null = null;
    try {
      const updates = await this.channel.poll(
        settings.token,
        offset ?? undefined,
      );
      for (const update of updates) {
        await this.receive(settings, update);
        const next = updateOffset(update);
        if (next !== null) offset = Math.max(offset ?? 0, next);
      }
    } catch (failure) {
      error = deliveryError(failure);
    }
    await this.store.recordPoll(settings, at, offset, error);
  }

  private async receive(
    settings: ChannelSettings & { token: string },
    update: unknown,
  ) {
    const message = zaloMessage(update);
    if (!message) return;
    const current = await this.store.settings();
    if (
      !ready(current, settings.mode) ||
      current.token !== settings.token ||
      current.webhookSecret !== settings.webhookSecret
    )
      return;
    const at = Date.now();
    const key =
      message.messageId &&
      JSON.stringify([settings.token, message.chatId, message.messageId]);
    if (key) {
      if ((this.seen.get(key) ?? 0) > at) return;
      if (this.seen.size >= 50000) {
        const oldest: unknown = this.seen.keys().next().value;
        if (typeof oldest === 'string') this.seen.delete(oldest);
      }
      this.seen.set(key, at + messageLifetime);
    }
    await this.handle(current, message, new Date(at));
  }

  private async link(
    settings: ChannelSettings & { token: string },
    message: ZaloMessage,
    args: string[],
    at: Date,
  ) {
    const [code] = args;
    let text = linkInstruction;
    if (args.length === 1 && /^\d{6}$/.test(code)) {
      const key = JSON.stringify([settings.token, message.chatId]);
      const previous = this.linkAttempts.get(key);
      const attempts =
        previous && previous.expiresAt > at.getTime()
          ? previous
          : { count: 0, expiresAt: at.getTime() + linkAttemptWindow };
      if (attempts.count >= 5) {
        text = 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.';
      } else {
        attempts.count++;
        this.linkAttempts.set(key, attempts);
        const status = await this.store.redeemCode(code, message, settings);
        if (status === 'unavailable') return;
        if (status === 'valid') {
          this.linkAttempts.delete(key);
          text = 'Đã liên kết tài khoản Zalo. Gõ /help để xem các lệnh.';
        } else if (status === 'account-linked') {
          text =
            'Tài khoản này đã liên kết với Zalo. Hãy gỡ liên kết trên web trước.';
        } else if (status === 'chat-linked') {
          text =
            'Zalo này đã liên kết với một tài khoản. Gõ /huylienket trước.';
        } else {
          text = 'Mã liên kết không hợp lệ hoặc đã hết hạn. ' + linkInstruction;
        }
      }
    }
    const linked = await this.store.linkByChat(message.chatId, settings);
    await this.delivery.send(
      settings.token,
      message.chatId,
      linked?.account.id ?? null,
      'lienket',
      text,
    );
  }

  private async handle(
    settings: ChannelSettings & { token: string },
    message: ZaloMessage,
    at: Date,
  ) {
    const parsed = parseCommand(message.text);
    if (parsed?.name === 'lienket') {
      await this.link(settings, message, parsed.args, at);
      return;
    }
    const link = await this.store.linkByChat(message.chatId, settings);
    const account = link?.account;
    if (!link || !account?.active) {
      await this.delivery.send(
        settings.token,
        message.chatId,
        null,
        'lienket',
        linkInstruction,
      );
      return;
    }
    if (!parsed && !message.text.trimStart().startsWith('/')) return;
    const name = parsed?.name;
    if (name === 'huylienket') {
      await this.store.removeLink({ id: link.id });
      await this.delivery.send(
        settings.token,
        message.chatId,
        account.id,
        name,
        'Đã hủy liên kết tài khoản Zalo.',
      );
      return;
    }
    const system = systemCommands.find((command) => command.name === name);
    const custom = system?.reply
      ? []
      : (await this.store.commands()).filter((command) =>
          allowed(command, account),
        );
    let text = 'Gõ /help để xem các lệnh bot.';
    let kind = 'help';
    if (name === 'help') {
      text = [
        'Các lệnh bot:',
        ...[...systemCommands, ...custom].map(
          (command) => `/${command.name} · ${command.description}`,
        ),
      ].join('\n');
    } else {
      const command = system ?? custom.find((item) => item.name === name);
      if (command?.reply) {
        text = await this.renderer.render(command.reply, {
          account,
          at,
          command,
        });
        kind = command.name;
      }
    }
    await this.delivery.send(
      settings.token,
      message.chatId,
      account.id,
      kind,
      text,
    );
  }

  async minute(at = new Date()) {
    const now = at.getTime();
    for (const [key, expires] of this.seen) {
      if (expires <= now) this.seen.delete(key);
    }
    for (const [key, attempts] of this.linkAttempts) {
      if (attempts.expiresAt <= now) this.linkAttempts.delete(key);
    }
    await this.store.cleanup(new Date(now - logRetention), at);
    await this.reminders(at);
  }

  async sendWordLink(
    report: { id: string; reportDate: string },
    recipients: { roles: Role[]; accountIds: string[] },
  ): Promise<{ sent: number; failed: number }> {
    const { enabled, token } = await this.store.settings();
    if (!enabled || !token) throw new NotifyError('Bot Zalo đang tắt.');

    const links = (await this.store.links()).filter(
      ({ account }) =>
        account.active &&
        (recipients.accountIds.includes(account.id) ||
          (account.role !== null && recipients.roles.includes(account.role))),
    );
    if (!links.length) return { sent: 0, failed: 0 };

    const templates = await this.store.templates();
    const template = templates.word_report ?? defaultTemplates.word_report;
    const at = new Date();
    let sent = 0;
    let failed = 0;
    let firstError: unknown;
    for (const { chatId, account } of links) {
      try {
        const text = await this.renderer.render(template, {
          account,
          at,
          reportId: report.id,
          reportDate: report.reportDate,
        });
        await this.delivery.send(
          token,
          chatId,
          account.id,
          'word_report',
          text,
        );
        sent++;
      } catch (error) {
        if (failed === 0) firstError = error;
        failed++;
        this.reportError(deliveryError(error));
      }
    }
    if (failed && !sent) throw firstError;
    return { sent, failed };
  }

  private async reminders(at: Date) {
    const settings = await this.store.settings();
    if (!settings.enabled || !settings.token) return;
    const day = vietnamClock(at).day;
    const jobs = (await this.store.reminderJobs()).filter((job) =>
      isReminderDue(job, job.lastSentOn, at),
    );
    if (!jobs.length) return;
    const templates = await this.store.templates();
    for (const job of jobs) {
      try {
        await this.sendReminder(
          settings,
          settings.token,
          job,
          templates[job.kind] ?? defaultTemplates[job.kind],
          day,
          at,
        );
      } catch (error) {
        this.reportError(deliveryError(error));
      }
    }
  }

  private async sendReminder(
    settings: ChannelSettings,
    token: string,
    job: ReminderJob,
    template: string,
    day: string,
    at: Date,
  ) {
    const { link, kind } = job;
    const pending =
      kind === 'pending'
        ? await this.data.pending(link.account.id, day)
        : undefined;
    if (pending?.length === 0) return;
    const text = await this.renderer.render(template, {
      account: link.account,
      at,
      daysBefore: kind === 'schedule' ? job.daysBefore : 0,
      pending,
    });
    if (await this.store.claimReminder(job, day, settings)) {
      await this.delivery.send(token, link.chatId, link.account.id, kind, text);
    }
  }
}
