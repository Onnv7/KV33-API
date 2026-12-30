import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import type { PlaceholderSource } from '../../daily-word/domain/daily-word';
import {
  modes,
  periods,
  linkReminderKinds,
  reminderKinds,
  type Period,
  type ReceiveMode,
  type ReminderKind,
} from '../domain/notify';

export class SettingsRequest {
  @ApiPropertyOptional() token?: string;
  @ApiProperty() enabled: boolean;
  @ApiProperty({ enum: modes }) mode: ReceiveMode;
  @ApiPropertyOptional() webhookBaseUrl?: string;
}

export class SettingsResponse {
  @ApiProperty() hasToken: boolean;
  @ApiProperty({ type: String, nullable: true }) tokenMasked: string | null;
  @ApiProperty() enabled: boolean;
  @ApiProperty({ enum: modes }) mode: ReceiveMode;
  @ApiProperty({ type: String, nullable: true }) webhookBaseUrl: string | null;
  @ApiProperty({ type: String, nullable: true }) webhookUrl: string | null;
  @ApiProperty({ type: String, nullable: true }) botName: string | null;
  @ApiProperty() publicUrlConfigured: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastPollAt: Date | null;
  @ApiProperty({ type: String, nullable: true }) lastError: string | null;
}

export class VerifyRequest {
  @ApiPropertyOptional() token?: string;
}

export class VerifyResponse {
  @ApiProperty() botName: string;
}

export class TextRequest {
  @ApiProperty() text: string;
}

export class TestRequest extends TextRequest {
  @ApiProperty({ format: 'uuid' }) accountId: string;
}

export class TextPreviewRequest extends TextRequest {
  @ApiPropertyOptional({ format: 'uuid' }) accountId?: string;
}

class CommandContentRequest {
  @ApiProperty() reply: string;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'object' },
  })
  blocks?: Record<string, PlaceholderSource>;
  @ApiPropertyOptional({ enum: periods }) period?: Period;
  @ApiPropertyOptional() mine?: boolean;
}

export class CommandPreviewRequest extends CommandContentRequest {
  @ApiPropertyOptional({ format: 'uuid' }) accountId?: string;
}

export class ReminderResponse {
  @ApiProperty({ enum: linkReminderKinds }) kind: ReminderKind;
  @ApiProperty() enabled: boolean;
  @ApiProperty({ example: '06:30' }) time: string;
  @ApiProperty({ minimum: 0, maximum: 7 }) daysBefore: number;
}

export class LinkResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) accountId: string;
  @ApiProperty() accountName: string;
  @ApiProperty() username: string;
  @ApiProperty({ enum: Role, nullable: true }) role: Role | null;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty() linkedAt: Date;
  @ApiProperty({ type: [ReminderResponse] }) reminders: ReminderResponse[];
}

class TagResponse {
  @ApiProperty({ example: '{ten}' }) tag: string;
  @ApiProperty() label: string;
}

export class TemplateResponse extends TextRequest {
  @ApiProperty({ enum: reminderKinds }) kind: ReminderKind;
  @ApiProperty({ type: [TagResponse] }) tags: TagResponse[];
}

export class CommandRequest extends CommandContentRequest {
  @ApiProperty({ minLength: 2, maxLength: 20, pattern: '^[a-z0-9_]+$' })
  name: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: Role, isArray: true }) roles: Role[];
  @ApiProperty() enabled: boolean;
}

export class CommandResponse extends CommandRequest {
  @ApiProperty() id: string;
  @ApiPropertyOptional() system?: boolean;
}

class LogResponse {
  @ApiProperty() id: string;
  @ApiProperty() at: Date;
  @ApiProperty({ type: String, nullable: true }) accountName: string | null;
  @ApiProperty() kind: string;
  @ApiProperty() ok: boolean;
  @ApiProperty({ type: String, nullable: true }) error: string | null;
  @ApiProperty({ maxLength: 200 }) preview: string;
}

export class LogPageResponse {
  @ApiProperty({ type: [LogResponse] }) items: LogResponse[];
  @ApiProperty() page: number;
  @ApiProperty() pageSize: number;
  @ApiProperty() totalItems: number;
}

class MyZaloResponse {
  @ApiProperty() linked: boolean;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ type: String, nullable: true }) botName: string | null;
  @ApiProperty() enabled: boolean;
}

export class MyLinksResponse {
  @ApiProperty({ type: MyZaloResponse }) zalo: MyZaloResponse;
}

export class CodeResponse {
  @ApiProperty({ example: '012345' }) code: string;
  @ApiProperty() expiresAt: Date;
}
