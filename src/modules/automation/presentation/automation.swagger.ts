import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { nodeTypes, type NodeType, type RunStatus } from '../domain/automation';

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

export class AutomationNodeResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: nodeTypes }) type: NodeType;
  @ApiProperty() enabled: boolean;
  @ApiProperty() runOnFailure: boolean;
  @ApiProperty({ type: AutomationTimingResponse })
  timing: AutomationTimingResponse;
  @ApiProperty({ type: AutomationConfigResponse })
  config: AutomationConfigResponse;
  @ApiProperty() x: number;
  @ApiProperty() y: number;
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

export class AutomationViewResponse {
  @ApiProperty({ type: [AutomationNodeResponse] })
  nodes: AutomationNodeResponse[];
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
  @ApiProperty({ type: [LinkedAccountResponse] })
  linkedAccounts: LinkedAccountResponse[];
}
