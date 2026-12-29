import { Role } from '../../../shared/domain/enums';
import {
  modes,
  reminderKinds,
  systemCommands,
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
  if (!Array.isArray(body) || body.length > reminderKinds.length) {
    throw new NotifyError('Danh sách nhắc việc không hợp lệ.');
  }
  const seen = new Set<ReminderKind>();
  return body.map((value: unknown) => {
    const { kind, enabled, time, daysBefore } = objectOf(value);
    const parsedKind = reminderKind(kind);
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

export function validateCommand(body: unknown): CommandInput {
  const { name, description, roles, reply, enabled } = objectOf(body);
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
    reply: requiredText(reply, 'Nội dung trả lời', 12000),
    enabled,
  };
}
