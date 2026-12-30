import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { linkReminderKinds } from '../../notify/domain/notify';
import {
  infoCardKeys,
  nodeTypes,
  type InfoCardKey,
  type NodeType,
  type ReminderSummary,
  type RunStatus,
} from '../domain/automation';

export class AutomationTimingResponse {
  @ApiProperty({ enum: ['fixed', 'after'] }) mode: 'fixed' | 'after';
  @ApiPropertyOptional({ example: '17:00' }) time?: string;
  @ApiPropertyOptional({ type: [Number], example: [1, 2, 3, 4, 5] })
  weekdays?: number[];
  @ApiPropertyOptional({ format: 'uuid' }) parentId?: string;
  @ApiPropertyOptional({ minimum: 0, maximum: 720 }) delayMinutes?: number;
}

export class AutomationConfigResponse {
  @ApiPropertyOptional({ enum: Role, isArray: true }) roles?: Role[];
  @ApiPropertyOptional({ type: [String] }) accountIds?: string[];
}

export class AutomationChainResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ minLength: 1, maxLength: 60, example: 'Nhóm buổi chiều' })
  name: string;
  @ApiProperty() x: number;
  @ApiProperty() y: number;
  @ApiProperty({ example: 320 }) width: number;
  @ApiProperty({ example: 160 }) height: number;
  @ApiProperty() collapsed: boolean;
}

export class AutomationNodeResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: nodeTypes }) type: NodeType;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  chainId: string | null;
  @ApiProperty() enabled: boolean;
  @ApiProperty() runOnFailure: boolean;
  @ApiProperty({ type: AutomationTimingResponse })
  timing: AutomationTimingResponse;
  @ApiProperty({ type: AutomationConfigResponse })
  config: AutomationConfigResponse;
  @ApiProperty() x: number;
  @ApiProperty() y: number;
}

export class InfoCardPlacementRequest {
  @ApiProperty({ enum: infoCardKeys }) key: InfoCardKey;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  chainId: string | null;
  @ApiProperty() x: number;
  @ApiProperty() y: number;
}

class InfoCardResponse extends InfoCardPlacementRequest {
  @ApiProperty({ example: 'Nhắc lịch kiểm tra' }) label: string;
  @ApiProperty({ enum: ['reminder', 'system'] }) kind: 'reminder' | 'system';
  @ApiProperty({ example: '3 người · 07:00, 16:30' }) summary: string;
}

class AutomationRunResponse {
  @ApiProperty({ enum: nodeTypes }) type: NodeType;
  @ApiProperty({ format: 'date' }) day: string;
  @ApiProperty({ enum: ['running', 'ok', 'error', 'skipped'] })
  status: RunStatus;
  @ApiProperty({ type: String, nullable: true }) error: string | null;
  @ApiProperty({ format: 'date-time' }) startedAt: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  finishedAt: string | null;
}

class SystemJobResponse {
  @ApiProperty() name: string;
  @ApiProperty() schedule: string;
  @ApiProperty() description: string;
}

class LinkedAccountResponse {
  @ApiProperty({ format: 'uuid' }) accountId: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: Role }) role: Role;
}

class ReminderSummaryResponse {
  @ApiProperty({ enum: linkReminderKinds }) kind: ReminderSummary['kind'];
  @ApiProperty({ example: 'Nhắc lịch kiểm tra' }) label: string;
  @ApiProperty() enabledCount: number;
  @ApiProperty({ type: [String], example: ['07:00', '17:00'] })
  times: string[];
  @ApiProperty({ type: String, format: 'date', nullable: true })
  lastSentOn: string | null;
}

export class AutomationViewResponse {
  @ApiProperty({ type: [AutomationChainResponse] })
  chains: AutomationChainResponse[];
  @ApiProperty({ type: [AutomationNodeResponse] })
  nodes: AutomationNodeResponse[];
  @ApiProperty({ type: [InfoCardResponse] }) infoCards: InfoCardResponse[];
  @ApiProperty({ format: 'date' }) today: string;
  @ApiProperty({ type: [AutomationRunResponse] })
  runs: AutomationRunResponse[];
  @ApiProperty({
    type: 'object',
    additionalProperties: {
      type: 'string',
      format: 'date-time',
      nullable: true,
    },
    example: { report_open: '2026-12-29T22:00:00.000Z' },
  })
  expected: Partial<Record<NodeType, string | null>>;
  @ApiProperty({ type: [SystemJobResponse] }) systemJobs: SystemJobResponse[];
  @ApiProperty({ type: [ReminderSummaryResponse] })
  reminders: ReminderSummaryResponse[];
  @ApiProperty({ type: [LinkedAccountResponse] })
  linkedAccounts: LinkedAccountResponse[];
}
