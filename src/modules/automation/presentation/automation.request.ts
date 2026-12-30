import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import { AutomationNodeResponse } from './automation.swagger';

export class SaveAutomationRequest {
  @ApiProperty({ type: [AutomationNodeResponse] })
  @Allow()
  nodes: AutomationNodeResponse[];
}
