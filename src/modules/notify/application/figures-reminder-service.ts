import { Role } from '../../../shared/domain/enums';
import {
  dueReminderTimes,
  isWeekend,
  officerMessage,
  summaryMessage,
  type FiguresReminderRun,
  type FiguresReminderSettings,
} from '../domain/figures-reminder';
import { vietnamClock } from '../domain/notify-rules';
import { NotifyError } from '../domain/notify-settings';
import { deliveryError, type NotifyDelivery } from './notify-delivery';
import type { ChannelSettings, Link, NotifyStore } from './notify-ports';

export interface FiguresReminderStore {
  settings(): Promise<FiguresReminderSettings>;
  save(actorId: string, settings: FiguresReminderSettings): Promise<void>;
  lastRun(): Promise<FiguresReminderRun | null>;
  record(run: FiguresReminderRun): Promise<void>;
  claim(day: string, time: string): Promise<boolean>;
  missingOfficers(day: string): Promise<{ id: string; name: string }[]>;
}

export type FiguresReminderOutcome = {
  sent: number;
  failed: number;
  skipped: 'locked' | 'weekend' | null;
};

type Bot = ChannelSettings & { token: string };

const skipResults = {
  locked: 'Bỏ qua: đang khóa nhập báo cáo',
  weekend: 'Bỏ qua: cuối tuần',
};

export class FiguresReminderService {
  constructor(
    private readonly store: FiguresReminderStore,
    private readonly notify: Pick<NotifyStore, 'settings' | 'links'>,
    private readonly delivery: Pick<NotifyDelivery, 'send'>,
    private readonly window: () => Promise<{
      isOpen: boolean;
      lockTime: string;
    }>,
    private readonly siteUrl: string,
    private readonly reportError: (message: string) => void,
  ) {}

  settings() {
    return this.store.settings();
  }

  async save(actorId: string, settings: FiguresReminderSettings) {
    await this.store.save(actorId, settings);
    return this.store.settings();
  }

  async tick(at = new Date()) {
    const settings = await this.store.settings();
    if (!settings.enabled) return;
    const due = dueReminderTimes(settings.times, at);
    if (!due.length) return;
    const bot = await this.bot();
    if (!bot) return;
    const { day } = vietnamClock(at);
    let claimed = false;
    for (const time of due) {
      if (await this.store.claim(day, time)) claimed = true;
    }
    if (!claimed) return;
    if (settings.skipWeekends && isWeekend(day)) {
      await this.store.record({ at, result: skipResults.weekend });
      return;
    }
    await this.run(bot, settings, at);
  }

  async runNow(at = new Date()) {
    const bot = await this.bot();
    if (!bot)
      throw new NotifyError(
        'Bot Zalo đang tắt. Bật bot trước khi gửi tin nhắc.',
      );
    return this.run(bot, await this.store.settings(), at);
  }

  private async bot(): Promise<Bot | null> {
    const settings = await this.notify.settings();
    return settings.enabled && settings.token
      ? { ...settings, token: settings.token }
      : null;
  }

  private async run(
    bot: Bot,
    settings: FiguresReminderSettings,
    at: Date,
  ): Promise<FiguresReminderOutcome> {
    const window = await this.window();
    if (!window.isOpen) {
      await this.store.record({ at, result: skipResults.locked });
      return { sent: 0, failed: 0, skipped: 'locked' };
    }
    const { day } = vietnamClock(at);
    const [missing, links] = await Promise.all([
      this.store.missingOfficers(day),
      this.notify.links(),
    ]);
    const missingIds = new Set(missing.map(({ id }) => id));
    const active = links.filter((link) => link.account.active);
    const outcome: FiguresReminderOutcome = {
      sent: 0,
      failed: 0,
      skipped: null,
    };
    await this.sendAll(
      bot,
      active.filter((link) => missingIds.has(link.account.id)),
      'figures_reminder',
      officerMessage(day, window.lockTime, this.siteUrl),
      outcome,
    );
    if (settings.adminSummary) {
      await this.sendAll(
        bot,
        active.filter((link) => link.account.role === Role.ADMIN),
        'figures_summary',
        summaryMessage(
          day,
          missing.map(({ name }) => name),
        ),
        outcome,
      );
    }
    const total = outcome.sent + outcome.failed;
    await this.store.record({
      at,
      result: outcome.failed
        ? `Thất bại: lỗi ${outcome.failed}/${total} tin`
        : `Thành công: đã gửi ${outcome.sent} tin`,
    });
    return outcome;
  }

  private async sendAll(
    bot: Bot,
    links: Link[],
    kind: string,
    text: string,
    outcome: FiguresReminderOutcome,
  ) {
    for (const link of links) {
      try {
        await this.delivery.send(
          bot.token,
          link.chatId,
          link.account.id,
          kind,
          text,
        );
        outcome.sent++;
      } catch (error) {
        outcome.failed++;
        this.reportError(deliveryError(error));
      }
    }
  }
}
