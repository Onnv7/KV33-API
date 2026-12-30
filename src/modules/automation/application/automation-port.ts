import type { ReportService } from '../../report/application/report-service';
import type {
  AutomationNode,
  AutomationRun,
  LinkedAccount,
  NodeRecord,
  NodeType,
} from '../domain/automation';

export const AUTOMATION_ACTIONS = Symbol('AUTOMATION_ACTIONS');

export interface AutomationActions {
  run(node: AutomationNode, day: string, at: Date): Promise<void>;
  linkedAccounts(): Promise<LinkedAccount[]>;
}

export interface AutomationStore {
  nodes(): Promise<NodeRecord[]>;
  replaceNodes(nodes: NodeRecord[], actorId: string): Promise<void>;
  runs(day: string): Promise<AutomationRun[]>;
  latestRuns(): Promise<AutomationRun[]>;
  claim(
    type: NodeType,
    day: string,
    status: 'running' | 'skipped',
    at: Date,
  ): Promise<boolean>;
  finish(
    type: NodeType,
    day: string,
    status: 'ok' | 'error',
    error: string | null,
    at: Date,
  ): Promise<void>;
  clearRuns(types: NodeType[], day: string): Promise<void>;
  expireRunning(before: Date): Promise<void>;
}

export type AutomationReport = Pick<
  ReportService,
  'window' | 'setTimes' | 'setNextChange'
>;
