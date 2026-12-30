import type { Role } from '../../../shared/domain/enums';
import type { DailyWordData } from '../../daily-word/application/daily-word-ports';
import type {
  Chat,
  Command,
  CommandInput,
  ReceiveMode,
  Reminder,
  ReminderKind,
} from '../domain/notify';
import type { linkCodeStatus } from '../domain/notify-rules';

export interface NotifyChannel {
  readonly id: 'zalo';
  verify(token: string): Promise<{ botName: string }>;
  send(token: string, chatId: string, text: string): Promise<void>;
  setWebhook(token: string, url: string, secret: string): Promise<void>;
  deleteWebhook(token: string): Promise<void>;
  poll(token: string, offset?: number): Promise<unknown[]>;
}

export type ChannelSettings = {
  token: string | null;
  enabled: boolean;
  mode: ReceiveMode;
  webhookBaseUrl: string | null;
  webhookSecret: string | null;
  botName: string | null;
  pollOffset: number | null;
  lastPollAt: Date | null;
  lastError: string | null;
};

export const initialSettings: ChannelSettings = {
  token: null,
  enabled: false,
  mode: 'polling',
  webhookBaseUrl: null,
  webhookSecret: null,
  botName: null,
  pollOffset: null,
  lastPollAt: null,
  lastError: null,
};

export type Account = {
  id: string;
  name: string;
  username: string;
  role: Role | null;
  active: boolean;
};
export type Visit = { name: string; ward: string | null; type: string };
export type DailyStats = {
  inspections: number;
  penalties: number;
  fine: number;
  outreach: number;
};

export interface NotifyData extends DailyWordData {
  account(id: string): Promise<Account | null>;
  schedule(accountId: string, from: string, to: string): Promise<Visit[]>;
  pending(accountId: string, today: string): Promise<Visit[]>;
  pendingOfficers(today: string): Promise<{ name: string; count: number }[]>;
  dailyStats(today: string): Promise<DailyStats>;
  todayWord(today: string): Promise<string | null>;
}

export type Link = {
  id: string;
  account: Account;
  chatId: string;
  displayName: string | null;
  linkedAt: Date;
  reminders: Reminder[];
};
export type LinkCode = { code: string; expiresAt: Date };
export type ReminderJob = Reminder & {
  id: string;
  lastSentOn: string | null;
  link: Link;
};
export type SendLog = {
  at: Date;
  accountId: string | null;
  kind: string;
  ok: boolean;
  error: string | null;
  preview: string;
};
export type LogPage = {
  items: (Omit<SendLog, 'accountId'> & {
    id: string;
    accountName: string | null;
  })[];
  page: number;
  pageSize: number;
  totalItems: number;
};

export interface NotifyStore {
  settings(): Promise<ChannelSettings>;
  changeSettings(
    change: (current: ChannelSettings) => Promise<ChannelSettings>,
  ): Promise<ChannelSettings>;
  recordPoll(
    current: ChannelSettings,
    at: Date,
    offset: number | null,
    error: string | null,
  ): Promise<void>;
  links(): Promise<Link[]>;
  linkByAccount(
    accountId: string,
    settings?: ChannelSettings,
  ): Promise<Link | null>;
  linkByChat(chatId: string, settings: ChannelSettings): Promise<Link | null>;
  issueCode(accountId: string): Promise<LinkCode>;
  redeemCode(
    code: string,
    chat: Chat,
    current: ChannelSettings,
  ): Promise<ReturnType<typeof linkCodeStatus> | 'unavailable'>;
  updateReminders(id: string, reminders: Reminder[]): Promise<Link>;
  removeLink(
    criteria: { id: string } | { accountId: string },
  ): Promise<Link | null>;
  templates(): Promise<Partial<Record<ReminderKind, string>>>;
  putTemplate(kind: ReminderKind, text: string): Promise<void>;
  commands(): Promise<Command[]>;
  saveCommand(input: CommandInput, id?: string): Promise<Command>;
  removeCommand(id: string): Promise<void>;
  reminderJobs(word: boolean): Promise<ReminderJob[]>;
  claimReminder(
    job: ReminderJob,
    day: string,
    current: ChannelSettings,
  ): Promise<boolean>;
  log(entry: SendLog): Promise<void>;
  logs(page: number, pageSize: number, since: Date): Promise<LogPage>;
  cleanup(logCutoff: Date, now: Date): Promise<void>;
}
