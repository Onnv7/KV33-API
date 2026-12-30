import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import {
  AutomationChainResponse,
  AutomationNodeResponse,
} from './automation.swagger';

export class SaveAutomationRequest {
  @ApiProperty({ type: [AutomationChainResponse] })
  @Allow()
  chains: AutomationChainResponse[];

  @ApiProperty({ type: [AutomationNodeResponse] })
  @Allow()
  nodes: AutomationNodeResponse[];
}
