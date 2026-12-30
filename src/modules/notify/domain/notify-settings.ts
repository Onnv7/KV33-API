import { Role } from '../../../shared/domain/enums';
import {
  DailyWordError,
  type DailyData,
  type PlaceholderSource,
  type Source,
} from '../../daily-word/domain/daily-word';
import { evaluate } from '../../daily-word/domain/evaluation';
import {
  isPlaceholderSource,
  isRecord,
  oneOf,
} from '../../daily-word/domain/placeholder-source';
import {
  modes,
  periods,
  linkReminderKinds,
  reminderKinds,
  systemCommands,
  tags,
  type CommandContent,
  type CommandInput,
  type ReceiveMode,
  type Reminder,
  type ReminderKind,
} from './notify';
import { timePattern } from './notify-rules';

export class NotifyError extends Error {
  constructor(
    message: string,
    readonly reason:
      'invalid' | 'not-found' | 'conflict' | 'provider' = 'invalid',
  ) {
    super(message);
  }
}

export type SettingsInput = {
  token: string | null;
  enabled: boolean;
  mode: ReceiveMode;
  webhookBaseUrl: string | null;
};

export function objectOf(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new NotifyError('Dữ liệu bot thông báo không hợp lệ.');
  }
  return value as Record<string, unknown>;
}

export function requiredText(value: unknown, label: string, maxLength: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength) {
    throw new NotifyError(`${label} phải có từ 1 đến ${maxLength} ký tự.`);
  }
  return value.trim();
}

export function optionalToken(value: unknown) {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !/^[a-z0-9:_~.-]{1,1024}$/i.test(value.trim())
  ) {
    throw new NotifyError('Token bot Zalo không hợp lệ.');
  }
  return value.trim();
}

export function baseUrl(value: unknown, httpsOnly: boolean) {
  if (value === undefined || (typeof value === 'string' && !value.trim()))
    return null;
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    !/^https?:\/\//i.test(value.trim())
  )
    return null;
  try {
    const url = new URL(value.trim());
    const protocolValid =
      url.protocol === 'https:' || (!httpsOnly && url.protocol === 'http:');
    if (
      !protocolValid ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return url.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function apiUrl(base: string, path: string) {
  const prefix = new URL(base).pathname.endsWith('/api') ? base : `${base}/api`;
  return `${prefix}/notify/${path}`;
}

export function validateSettings(
  body: unknown,
  currentToken: string | null,
): SettingsInput {
  const { token, enabled, mode, webhookBaseUrl } = objectOf(body);
  if (
    typeof enabled !== 'boolean' ||
    (mode !== modes[0] && mode !== modes[1])
  ) {
    throw new NotifyError('Trạng thái hoặc chế độ nhận tin Zalo không hợp lệ.');
  }
  const nextToken = optionalToken(token) ?? currentToken;
  const url = baseUrl(webhookBaseUrl, true);
  if (
    (mode === 'webhook' && !url) ||
    (webhookBaseUrl !== undefined && webhookBaseUrl !== '' && !url)
  ) {
    throw new NotifyError('Địa chỉ webhook phải là URL HTTPS hợp lệ.');
  }
  if (enabled && !nextToken)
    throw new NotifyError('Nhập token trước khi bật bot Zalo.');
  return { token: nextToken, enabled, mode, webhookBaseUrl: url };
}

export function reminderKind(value: unknown): ReminderKind {
  const kind = reminderKinds.find((item) => item === value);
  if (!kind) throw new NotifyError('Loại nhắc việc không hợp lệ.');
  return kind;
}

export function validateReminders(body: unknown): Reminder[] {
  if (!Array.isArray(body) || body.length > linkReminderKinds.length) {
    throw new NotifyError('Danh sách nhắc việc không hợp lệ.');
  }
  const seen = new Set<ReminderKind>();
  return body.map((value: unknown) => {
    const { kind, enabled, time, daysBefore } = objectOf(value);
    const parsedKind = linkReminderKinds.find((item) => item === kind);
    if (!parsedKind) throw new NotifyError('Loại nhắc việc không hợp lệ.');
    if (
      seen.has(parsedKind) ||
      typeof enabled !== 'boolean' ||
      typeof time !== 'string' ||
      !timePattern.test(time) ||
      typeof daysBefore !== 'number' ||
      !Number.isInteger(daysBefore) ||
      daysBefore < 0 ||
      daysBefore > 7
    ) {
      throw new NotifyError(
        'Nhắc việc phải có giờ HH:mm và số ngày báo trước từ 0 đến 7.',
      );
    }
    seen.add(parsedKind);
    return { kind: parsedKind, enabled, time, daysBefore };
  });
}

function commandBlocks(reply: string, value: unknown) {
  if (!isRecord(value))
    throw new NotifyError('Danh sách khối dữ liệu không hợp lệ.');
  const used = new Set(
    Array.from(reply.matchAll(/\{([a-z0-9_]+)\}/g), ([, key]) => key),
  );
  const blocks: [string, PlaceholderSource][] = [];
  for (const key of used) {
    const isTag = Object.hasOwn(tags, key);
    if (!Object.hasOwn(value, key)) {
      if (isTag) continue;
      throw new NotifyError(
        `Nội dung trả lời có {${key}} không phải thẻ hệ thống hay khối dữ liệu.`,
      );
    }
    if (isTag || !/^[a-z0-9_]{2,30}$/.test(key)) {
      throw new NotifyError(
        `Tên khối “${key}” phải có 2 đến 30 ký tự a-z, 0-9 hoặc _, và khác thẻ hệ thống.`,
      );
    }
    const block = value[key];
    if (!isPlaceholderSource(block))
      throw new NotifyError(`Cấu hình khối “${key}” không hợp lệ.`);
    blocks.push([key, block]);
  }
  return Object.fromEntries(blocks);
}

export function validateCommandContent(body: unknown): CommandContent {
  const { reply, blocks = {}, period = 'today', mine = false } = objectOf(body);
  if (!oneOf(period, periods) || typeof mine !== 'boolean') {
    throw new NotifyError('Kỳ số liệu của lệnh không hợp lệ.');
  }
  const text = requiredText(reply, 'Nội dung trả lời', 12000);
  return {
    reply: text,
    blocks: commandBlocks(text, blocks),
    period,
    mine,
  };
}

export function validateBlockFields(
  blocks: Record<string, PlaceholderSource>,
  sources: Source[],
) {
  for (const [key, block] of Object.entries(blocks)) {
    if (block.kind === 'date' || block.kind === 'text') continue;
    const fields = new Map(
      sources
        .find(({ id }) => id === block.source)
        ?.fields.map((field) => [field.id, field]),
    );
    const summed = block.kind === 'sum' ? fields.get(block.fieldId) : undefined;
    if (
      block.filters.some(({ fieldId }) => !fields.has(fieldId)) ||
      (block.kind === 'sum' &&
        summed?.type !== 'number' &&
        summed?.type !== 'money')
    ) {
      throw new NotifyError(`Khối “${key}” dùng cột không hợp lệ.`);
    }
  }
  const empty: DailyData = {
    inspection: [],
    penalty: [],
    outreach: [],
    figures: [],
  };
  try {
    evaluate(
      { placeholders: blocks, tables: {} },
      sources,
      empty,
      '2026-12-31',
    );
  } catch (error) {
    if (error instanceof DailyWordError) throw new NotifyError(error.message);
    throw error;
  }
}

export function validateCommand(body: unknown): CommandInput {
  const { name, description, roles, enabled } = objectOf(body);
  if (
    typeof name !== 'string' ||
    !/^[a-z0-9_]{2,20}$/.test(name) ||
    systemCommands.some((command) => command.name === name)
  ) {
    throw new NotifyError(
      'Tên lệnh phải có 2 đến 20 ký tự a-z, 0-9 hoặc _, và khác lệnh hệ thống.',
    );
  }
  const validRoles = Object.values(Role);
  if (
    typeof enabled !== 'boolean' ||
    !Array.isArray(roles) ||
    !roles.every((role: unknown): role is Role =>
      validRoles.some((valid) => valid === role),
    )
  ) {
    throw new NotifyError('Trạng thái hoặc vai trò của lệnh không hợp lệ.');
  }
  return {
    name,
    description: requiredText(description, 'Mô tả', 255),
    roles: [...new Set(roles)],
    ...validateCommandContent(body),
    enabled,
  };
}
