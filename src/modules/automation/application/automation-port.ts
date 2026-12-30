import type { ReportService } from '../../report/application/report-service';
import type {
  AutomationChain,
  AutomationNode,
  AutomationRun,
  InfoCardPlacement,
  LinkedAccount,
  NodeRecord,
  NodeType,
  ReminderSummary,
} from '../domain/automation';

export const AUTOMATION_ACTIONS = Symbol('AUTOMATION_ACTIONS');

export interface AutomationActions {
  run(node: AutomationNode, day: string, at: Date): Promise<void>;
  linkedAccounts(): Promise<LinkedAccount[]>;
  reminders(): Promise<ReminderSummary[]>;
}

export interface AutomationStore {
  chains(): Promise<AutomationChain[]>;
  nodes(): Promise<NodeRecord[]>;
  infoCards(): Promise<InfoCardPlacement[]>;
  saveGraph(
    chains: AutomationChain[],
    nodes: NodeRecord[],
    actorId: string,
    infoCards?: InfoCardPlacement[],
  ): Promise<void>;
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
