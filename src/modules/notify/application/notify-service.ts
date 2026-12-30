import { randomBytes } from 'node:crypto';
import {
  defaultTemplates,
  reminderKinds,
  systemCommands,
  tags,
  type CommandContent,
  type CommandInput,
  type Reminder,
  type ReminderKind,
} from '../domain/notify';
import {
  apiUrl,
  NotifyError,
  validateBlockFields,
  validateSettings,
} from '../domain/notify-settings';
import type {
  ChannelSettings,
  Link,
  NotifyChannel,
  NotifyData,
  NotifyStore,
} from './notify-ports';
import { NotifyDelivery } from './notify-delivery';
import { NotifyRenderer } from './notify-renderer';

export const logRetention = 30 * 24 * 60 * 60 * 1000;

export function linkView({
  id,
  account,
  displayName,
  linkedAt,
  reminders,
}: Link) {
  return {
    id,
    accountId: account.id,
    accountName: account.name,
    username: account.username,
    role: account.role,
    displayName,
    linkedAt,
    reminders,
  };
}

function webhookUrl(settings: ChannelSettings) {
  return settings.webhookBaseUrl && settings.webhookSecret
    ? apiUrl(settings.webhookBaseUrl, 'zalo/webhook/' + settings.webhookSecret)
    : null;
}

export class NotifyService {
  constructor(
    private readonly store: NotifyStore,
    private readonly channel: NotifyChannel,
    private readonly data: NotifyData,
    private readonly renderer: NotifyRenderer,
    private readonly delivery: NotifyDelivery,
  ) {}

  private settingsView(settings: ChannelSettings) {
    const {
      token,
      enabled,
      mode,
      webhookBaseUrl,
      botName,
      lastPollAt,
      lastError,
    } = settings;
    return {
      hasToken: !!token,
      tokenMasked: token
        ? '••••••••' + (token.length > 8 ? token.slice(-4) : '')
        : null,
      enabled,
      mode,
      webhookBaseUrl,
      webhookUrl: mode === 'webhook' ? webhookUrl(settings) : null,
      botName,
      publicUrlConfigured: !!this.renderer.publicUrl,
      lastPollAt,
      lastError,
    };
  }

  async settings() {
    return this.settingsView(await this.store.settings());
  }

  async updateSettings(body: unknown) {
    const settings = await this.store.changeSettings(async (current) => {
      const input = validateSettings(body, current.token);
      const { token, mode } = input;
      const changed = token !== current.token;
      const botName =
        token && changed
          ? (await this.channel.verify(token)).botName
          : current.botName;
      const next = {
        ...current,
        ...input,
        botName,
        webhookSecret:
          token && mode === 'webhook'
            ? (!changed && current.webhookSecret) ||
              randomBytes(24).toString('hex')
            : null,
        pollOffset: changed ? null : current.pollOffset,
        lastPollAt: changed ? null : current.lastPollAt,
        lastError: null,
      };
      if (token) {
        const url = webhookUrl(next);
        if (url && next.webhookSecret) {
          await this.channel.setWebhook(token, url, next.webhookSecret);
        } else {
          await this.channel.deleteWebhook(token).catch(() => undefined);
        }
      }
      if (changed && current.token && current.webhookSecret) {
        try {
          await this.channel.deleteWebhook(current.token);
        } catch {
          next.lastError = 'Không thể xóa webhook của bot Zalo cũ.';
        }
      }
      return next;
    });
    return this.settingsView(settings);
  }

  async verify(token?: string) {
    const value = token ?? (await this.store.settings()).token;
    if (!value) throw new NotifyError('Chưa cấu hình token bot Zalo.');
    return this.channel.verify(value);
  }

  async test(accountId: string, text: string) {
    const settings = await this.store.settings();
    if (!settings.token) throw new NotifyError('Chưa cấu hình token bot Zalo.');
    const link = await this.store.linkByAccount(accountId, settings);
    if (!link)
      throw new NotifyError('Tài khoản chưa liên kết Zalo.', 'not-found');
    await this.delivery.send(
      settings.token,
      link.chatId,
      accountId,
      'test',
      text,
    );
  }

  async links() {
    return (await this.store.links()).map(linkView);
  }

  async updateReminders(id: string, reminders: Reminder[]) {
    return linkView(await this.store.updateReminders(id, reminders));
  }

  async removeLink(id: string) {
    const settings = await this.store.settings();
    const link = await this.store.removeLink({ id });
    if (!link)
      throw new NotifyError('Không tìm thấy liên kết Zalo.', 'not-found');
    if (settings.token) {
      await this.delivery
        .send(
          settings.token,
          link.chatId,
          link.account.id,
          'unlink',
          'Quản trị viên đã gỡ liên kết Zalo với tài khoản của bạn.',
        )
        .catch(() => undefined);
    }
  }

  async myLinks(accountId: string) {
    const [settings, link] = await Promise.all([
      this.store.settings(),
      this.store.linkByAccount(accountId),
    ]);
    return {
      zalo: {
        linked: !!link,
        displayName: link?.displayName ?? null,
        botName: settings.botName,
        enabled: settings.enabled,
      },
    };
  }

  issueCode(accountId: string) {
    return this.store.issueCode(accountId);
  }

  async unlinkMe(accountId: string) {
    await this.store.removeLink({ accountId });
  }

  private templateView(kind: ReminderKind, text: string) {
    return {
      kind,
      text,
      tags: Object.entries(tags).map(([name, label]) => ({
        tag: `{${name}}`,
        label,
      })),
    };
  }

  async templates() {
    const texts = await this.store.templates();
    return reminderKinds.map((kind) =>
      this.templateView(kind, texts[kind] ?? defaultTemplates[kind]),
    );
  }

  async updateTemplate(kind: ReminderKind, text: string) {
    await this.store.putTemplate(kind, text);
    return this.templateView(kind, text);
  }

  async preview(
    text: string,
    accountId: string | undefined,
    ownId: string,
    command?: CommandContent,
  ) {
    if (command) await this.checkBlocks(command);
    const account = await this.data.account(accountId ?? ownId);
    if (!account)
      throw new NotifyError('Không tìm thấy tài khoản.', 'not-found');
    return {
      text: await this.renderer.render(text, {
        account,
        at: new Date(),
        command,
      }),
    };
  }

  async commands() {
    return [...systemCommands, ...(await this.store.commands())];
  }

  sources() {
    return this.data.sources();
  }

  private async checkBlocks({ blocks }: CommandContent) {
    if (Object.keys(blocks).length)
      validateBlockFields(blocks, await this.data.sources());
  }

  async saveCommand(command: CommandInput, id?: string) {
    await this.checkBlocks(command);
    return this.store.saveCommand(command, id);
  }

  removeCommand(id: string) {
    return this.store.removeCommand(id);
  }

  logs(page: number, pageSize: number) {
    return this.store.logs(page, pageSize, new Date(Date.now() - logRetention));
  }
}
