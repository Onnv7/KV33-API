import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  DataSource,
  IsNull,
  LessThan,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import { AccountEntity } from '../../../database/entities/account.entity';
import { NotifyChannelEntity } from '../../../database/entities/notify-channel.entity';
import { NotifyCommandEntity } from '../../../database/entities/notify-command.entity';
import { NotifyLinkCodeEntity } from '../../../database/entities/notify-link-code.entity';
import { NotifyLinkEntity } from '../../../database/entities/notify-link.entity';
import { NotifyLogEntity } from '../../../database/entities/notify-log.entity';
import { NotifyReminderEntity } from '../../../database/entities/notify-reminder.entity';
import { NotifyTemplateEntity } from '../../../database/entities/notify-template.entity';
import { ReportWindowEntity } from '../../../database/entities/report-window.entity';
import { AccountStatus } from '../../../shared/domain/enums';
import {
  initialSettings,
  type Account,
  type ChannelSettings,
  type Link,
  type NotifyStore,
  type ReminderJob,
  type SendLog,
} from '../application/notify-ports';
import {
  channelId as channel,
  type Chat,
  type CommandInput,
  type Reminder,
  type ReminderKind,
} from '../domain/notify';
import { defaultReminders, linkCodeStatus } from '../domain/notify-rules';
import { NotifyError } from '../domain/notify-settings';

const accountRelations = { profile: true, role: true } as const;
const linkRelations = { account: accountRelations } as const;

function settingsOf(row: NotifyChannelEntity | null): ChannelSettings {
  if (!row) return { ...initialSettings };
  const {
    token,
    enabled,
    mode,
    webhookBaseUrl,
    webhookSecret,
    botName,
    pollOffset,
    lastPollAt,
    lastError,
  } = row;
  return {
    token,
    enabled,
    mode,
    webhookBaseUrl,
    webhookSecret,
    botName,
    pollOffset: pollOffset === null ? null : Number(pollOffset),
    lastPollAt,
    lastError,
  };
}

export function accountOf(account: AccountEntity): Account {
  return {
    id: account.id,
    name:
      [account.profile?.firstName, account.profile?.lastName]
        .filter(Boolean)
        .join(' ')
        .trim() || account.username,
    username: account.username,
    role: account.role?.name ?? null,
    active: account.status === AccountStatus.ACTIVE,
  };
}

function reminderOf({
  kind,
  enabled,
  time,
  daysBefore,
}: NotifyReminderEntity): Reminder {
  return { kind, enabled, time, daysBefore };
}

function linkOf(
  { id, account, chatId, displayName, linkedAt }: NotifyLinkEntity,
  reminders: NotifyReminderEntity[] = [],
): Link {
  return {
    id,
    account: accountOf(account),
    chatId,
    displayName,
    linkedAt,
    reminders: reminders.map(reminderOf),
  };
}

function currentBot(row: NotifyChannelEntity, current: ChannelSettings) {
  return (
    row.enabled &&
    row.token === current.token &&
    row.mode === current.mode &&
    row.webhookSecret === current.webhookSecret
  );
}

function linkMissing() {
  return new NotifyError('Không tìm thấy liên kết Zalo.', 'not-found');
}

function commandMissing() {
  return new NotifyError('Không tìm thấy lệnh bot.', 'not-found');
}

@Injectable()
export class TypeOrmNotifyStore implements NotifyStore {
  constructor(private readonly database: DataSource) {}

  private async lockedChannel<T>(
    work: (manager: EntityManager, row: NotifyChannelEntity) => Promise<T>,
  ) {
    await this.database.manager
      .createQueryBuilder()
      .insert()
      .into(NotifyChannelEntity)
      .values({ id: channel })
      .orIgnore()
      .execute();
    return this.database.transaction(async (manager) => {
      const row = await manager.findOneOrFail(NotifyChannelEntity, {
        where: { id: channel },
        lock: { mode: 'pessimistic_write' },
      });
      return work(manager, row);
    });
  }

  async settings() {
    return settingsOf(
      await this.database.manager.findOneBy(NotifyChannelEntity, {
        id: channel,
      }),
    );
  }

  changeSettings(
    change: (current: ChannelSettings) => Promise<ChannelSettings>,
  ) {
    return this.lockedChannel(async (manager, row) => {
      const next = await change(settingsOf(row));
      if (row.token !== next.token) {
        await manager.delete(NotifyLinkCodeEntity, { channel });
        await manager.delete(NotifyLinkEntity, { channel });
      }
      await manager.update(
        NotifyChannelEntity,
        { id: channel },
        {
          ...next,
          pollOffset: next.pollOffset === null ? null : String(next.pollOffset),
        },
      );
      return next;
    });
  }

  async recordPoll(
    current: ChannelSettings,
    at: Date,
    offset: number | null,
    error: string | null,
  ) {
    await this.lockedChannel(async (manager, row) => {
      if (!currentBot(row, current)) return;
      const nextOffset = Math.max(offset ?? -1, Number(row.pollOffset ?? -1));
      await manager.update(
        NotifyChannelEntity,
        { id: channel },
        {
          pollOffset: nextOffset < 0 ? null : String(nextOffset),
          lastPollAt: at,
          lastError: error,
        },
      );
    });
  }

  private async findLink(
    manager: EntityManager,
    criteria: FindOptionsWhere<NotifyLinkEntity>,
    settings?: ChannelSettings,
  ) {
    const query = manager
      .createQueryBuilder(NotifyLinkEntity, 'link')
      .innerJoinAndSelect('link.account', 'account')
      .leftJoinAndSelect('account.profile', 'profile')
      .leftJoinAndSelect('account.role', 'role')
      .where({ ...criteria, channel });
    if (settings) {
      query.innerJoin(
        NotifyChannelEntity,
        'bot',
        'bot.id = link.channel AND BINARY bot.token = :token',
        {
          token: settings.token,
        },
      );
    }
    const link = await query.getOne();
    return link ? linkOf(link) : null;
  }

  async links() {
    const [links, reminders] = await Promise.all([
      this.database.manager.find(NotifyLinkEntity, {
        where: { channel },
        relations: linkRelations,
        order: { linkedAt: 'DESC', id: 'ASC' },
      }),
      this.database.manager.find(NotifyReminderEntity, {
        where: { link: { channel } },
      }),
    ]);
    const byLink = new Map<string, NotifyReminderEntity[]>();
    for (const reminder of reminders) {
      const values = byLink.get(reminder.linkId) ?? [];
      values.push(reminder);
      byLink.set(reminder.linkId, values);
    }
    return links.map((link) => linkOf(link, byLink.get(link.id)));
  }

  linkByAccount(accountId: string, settings?: ChannelSettings) {
    return this.findLink(this.database.manager, { accountId }, settings);
  }

  linkByChat(chatId: string, settings: ChannelSettings) {
    return this.findLink(this.database.manager, { chatId }, settings);
  }

  issueCode(accountId: string) {
    return this.lockedChannel(async (manager, row) => {
      const now = new Date();
      if (!row.enabled || !row.token)
        throw new NotifyError('Bot Zalo đang tắt.');
      if (await manager.existsBy(NotifyLinkEntity, { channel, accountId })) {
        throw new NotifyError('Tài khoản đã liên kết Zalo.', 'conflict');
      }
      const previous = await manager.findOneBy(NotifyLinkCodeEntity, {
        channel,
        accountId,
      });
      if (previous)
        await manager.delete(NotifyLinkCodeEntity, { code: previous.code });
      const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
      for (let attempt = 0; attempt < 20; attempt++) {
        const code = String(randomInt(1000000)).padStart(6, '0');
        if (code === previous?.code) continue;
        const existing = await manager.findOneBy(NotifyLinkCodeEntity, {
          code,
        });
        if (
          existing &&
          (existing.expiresAt > now || existing.channel !== channel)
        )
          continue;
        if (existing) await manager.delete(NotifyLinkCodeEntity, { code });
        await manager.insert(NotifyLinkCodeEntity, {
          code,
          channel,
          accountId,
          expiresAt,
        });
        return { code, expiresAt };
      }
      throw new NotifyError('Không thể cấp mã liên kết. Vui lòng thử lại.');
    });
  }

  redeemCode(code: string, chat: Chat, current: ChannelSettings) {
    return this.lockedChannel(async (manager, row) => {
      const now = new Date();
      if (!currentBot(row, current)) return 'unavailable';
      const record = await manager.findOneBy(NotifyLinkCodeEntity, {
        code,
        channel,
      });
      if (!record || record.expiresAt <= now) return 'invalid';
      const { accountId } = record;
      const [account, accountLinked, chatLinked, window] = await Promise.all([
        manager.findOne(AccountEntity, {
          where: { id: accountId },
          relations: { role: true },
        }),
        manager.existsBy(NotifyLinkEntity, { channel, accountId }),
        manager.existsBy(NotifyLinkEntity, { channel, chatId: chat.chatId }),
        manager.findOneBy(ReportWindowEntity, { id: 1 }),
      ]);
      const status = linkCodeStatus(record, now, accountLinked, chatLinked);
      if (status !== 'valid') return status;
      if (account?.status !== AccountStatus.ACTIVE) return 'invalid';
      const { chatId, displayName } = chat;
      const link = await manager.save(
        manager.create(NotifyLinkEntity, {
          channel,
          accountId,
          chatId,
          displayName,
        }),
      );
      await manager.insert(
        NotifyReminderEntity,
        defaultReminders(
          account.role?.name ?? null,
          window?.lockTime ?? null,
        ).map((reminder) => ({ ...reminder, linkId: link.id })),
      );
      await manager.delete(NotifyLinkCodeEntity, { code, channel });
      return 'valid';
    });
  }

  updateReminders(id: string, reminders: Reminder[]) {
    return this.lockedChannel(async (manager) => {
      const link = await manager.findOne(NotifyLinkEntity, {
        where: { id, channel },
        relations: linkRelations,
      });
      if (!link) throw linkMissing();
      const current = await manager.findBy(NotifyReminderEntity, {
        linkId: id,
      });
      const changes = reminders.map((reminder) => {
        const previous = current.find(({ kind }) => kind === reminder.kind);
        return manager.create(NotifyReminderEntity, {
          ...previous,
          ...reminder,
          linkId: id,
        });
      });
      if (changes.length) await manager.save(changes);
      return linkOf(
        link,
        await manager.findBy(NotifyReminderEntity, { linkId: id }),
      );
    });
  }

  removeLink(criteria: { id: string } | { accountId: string }) {
    return this.lockedChannel(async (manager) => {
      const link = await this.findLink(manager, criteria);
      if (link) await manager.delete(NotifyLinkEntity, { id: link.id });
      if ('accountId' in criteria) {
        await manager.delete(NotifyLinkCodeEntity, {
          channel,
          accountId: criteria.accountId,
        });
      }
      return link;
    });
  }

  async templates() {
    const rows = await this.database.manager.findBy(NotifyTemplateEntity, {
      channel,
    });
    return Object.fromEntries(rows.map(({ kind, text }) => [kind, text]));
  }

  async putTemplate(kind: ReminderKind, text: string) {
    await this.database.manager.upsert(
      NotifyTemplateEntity,
      { channel, kind, text },
      ['channel', 'kind'],
    );
  }

  private commandOf({
    id,
    name,
    description,
    roles,
    reply,
    enabled,
    blocks,
    period,
    mine,
  }: NotifyCommandEntity) {
    return {
      id,
      name,
      description,
      roles,
      reply,
      enabled,
      blocks: blocks ?? {},
      period,
      mine,
    };
  }

  async commands() {
    const rows = await this.database.manager.find(NotifyCommandEntity, {
      where: { channel },
      order: { name: 'ASC' },
    });
    return rows.map((row) => this.commandOf(row));
  }

  saveCommand(input: CommandInput, id?: string) {
    return this.lockedChannel(async (manager) => {
      const current = id
        ? await manager.findOneBy(NotifyCommandEntity, { id, channel })
        : null;
      if (id && !current) throw commandMissing();
      const duplicate = await manager.findOneBy(NotifyCommandEntity, {
        channel,
        name: input.name,
      });
      if (duplicate && duplicate.id !== id)
        throw new NotifyError('Tên lệnh đã tồn tại.', 'conflict');
      const row = await manager.save(
        manager.create(NotifyCommandEntity, { ...current, channel, ...input }),
      );
      return this.commandOf(row);
    });
  }

  async removeCommand(id: string) {
    await this.lockedChannel(async (manager) => {
      const result = await manager.delete(NotifyCommandEntity, { id, channel });
      if (!result.affected) throw commandMissing();
    });
  }

  async reminderJobs(word: boolean) {
    const rows = await this.database.manager.find(NotifyReminderEntity, {
      where: {
        enabled: true,
        kind: word ? 'word_report' : Not('word_report'),
        link: { channel, account: { status: AccountStatus.ACTIVE } },
      },
      relations: { link: linkRelations },
    });
    return rows.map((row) => ({
      ...reminderOf(row),
      id: row.id,
      lastSentOn: row.lastSentOn,
      link: linkOf(row.link),
    }));
  }

  claimReminder(job: ReminderJob, day: string, current: ChannelSettings) {
    return this.lockedChannel(async (manager, row) => {
      if (!currentBot(row, current)) return false;
      const criteria = {
        id: job.id,
        enabled: true,
        time: job.time,
        daysBefore: job.daysBefore,
      };
      const result = await manager.update(
        NotifyReminderEntity,
        [
          { ...criteria, lastSentOn: IsNull() },
          { ...criteria, lastSentOn: LessThan(day) },
        ],
        { lastSentOn: day },
      );
      return !!result.affected;
    });
  }

  async log(entry: SendLog) {
    await this.database.manager.insert(NotifyLogEntity, { channel, ...entry });
  }

  async logs(page: number, pageSize: number, since: Date) {
    const [rows, totalItems] = await this.database.manager.findAndCount(
      NotifyLogEntity,
      {
        where: { channel, at: MoreThanOrEqual(since) },
        relations: { account: { profile: true } },
        order: { at: 'DESC', id: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      },
    );
    const items = rows.map(({ id, at, account, kind, ok, error, preview }) => ({
      id,
      at,
      accountName: account ? accountOf(account).name : null,
      kind,
      ok,
      error,
      preview,
    }));
    return { items, page, pageSize, totalItems };
  }

  async latestSends(kinds: readonly string[]) {
    const rows = await Promise.all(
      kinds.map((kind) =>
        this.database.manager.findOne(NotifyLogEntity, {
          where: { channel, kind },
          order: { at: 'DESC', id: 'DESC' },
        }),
      ),
    );
    return Object.fromEntries(
      rows.flatMap((row) =>
        row ? [[row.kind, { at: row.at, ok: row.ok, error: row.error }]] : [],
      ),
    ) as Partial<
      Record<string, { at: Date; ok: boolean; error: string | null }>
    >;
  }

  async cleanup(logCutoff: Date, now: Date) {
    await Promise.all([
      this.database.manager.delete(NotifyLogEntity, {
        channel,
        at: LessThan(logCutoff),
      }),
      this.database.manager.delete(NotifyLinkCodeEntity, {
        channel,
        expiresAt: LessThanOrEqual(now),
      }),
    ]);
  }
}
