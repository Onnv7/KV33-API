import { Role } from '../../../shared/domain/enums';
import { dayInVietnam } from '../../daily-word/domain/calendar';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import {
  AutomationError,
  buildInfoCards,
  decide,
  descendants,
  dueAt,
  expectedAt,
  nextWindowChange,
  nodeTypes,
  orderNodes,
  parentRun,
  publicNode,
  systemJobs,
  timingChanged,
  validateGraph,
  type AutomationNode,
  type AutomationRun,
  type AutomationView,
  type NodeRecord,
  type NodeType,
} from '../domain/automation';
import type {
  AutomationActions,
  AutomationReport,
  AutomationStore,
} from './automation-port';

const interruptedAfter = 30 * 60_000;

function requireAdmin(actor: Actor) {
  if (actor.role !== Role.ADMIN)
    throw new AutomationError(
      'forbidden',
      'Bạn không có quyền cấu hình lịch chạy tự động.',
    );
}

function errorMessage(error: unknown) {
  return error instanceof Error && error.message
    ? error.message
    : 'Không chạy được việc này.';
}

function isFailed(run: AutomationRun | undefined) {
  return run?.status === 'error' || run?.status === 'skipped';
}

export class AutomationService {
  constructor(
    private readonly store: AutomationStore,
    private readonly actions: AutomationActions,
    private readonly report: AutomationReport,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async view(actor: Actor): Promise<AutomationView> {
    requireAdmin(actor);
    return this.buildView();
  }

  async save(actor: Actor, body: unknown): Promise<AutomationView> {
    requireAdmin(actor);
    const accounts = await this.actions.linkedAccounts();
    const { chains, nodes, infoCards } = validateGraph(
      body,
      new Set(accounts.map((account) => account.accountId)),
    );
    const now = this.now();
    const previous = new Map(
      (await this.store.nodes()).map((node) => [node.id, node]),
    );
    const records: NodeRecord[] = nodes.map((node) => {
      const old = previous.get(node.id);
      return {
        ...node,
        timingChangedAt:
          old && !timingChanged(old, node) ? old.timingChangedAt : now,
      };
    });
    await this.store.saveGraph(chains, records, actor.id, infoCards);
    await this.mirrorTimes(records);
    const runs = await this.store.runs(dayInVietnam(now));
    await this.report.setNextChange(nextWindowChange(records, runs, now));
    return this.buildView();
  }

  async rerun(actor: Actor, type: string): Promise<AutomationView> {
    requireAdmin(actor);
    const day = dayInVietnam(this.now());
    const nodes = await this.store.nodes();
    const node = nodes.find((item) => item.type === type);
    const runs = await this.store.runs(day);
    if (!node || !isFailed(runs.find((run) => run.type === type)))
      throw new AutomationError(
        'invalid',
        'Chỉ chạy lại thẻ lỗi hoặc bị bỏ qua.',
      );
    const cleared = [
      node.type,
      ...descendants(nodes, node.id)
        .filter((child) =>
          isFailed(runs.find((run) => run.type === child.type)),
        )
        .map((child) => child.type),
    ];
    await this.store.clearRuns(cleared, day);
    if (node.enabled) await this.execute(node, day);
    else await this.store.claim(node.type, day, 'skipped', this.now());
    await this.tick();
    return this.buildView();
  }

  async tick() {
    const now = this.now();
    const day = dayInVietnam(now);
    await this.store.expireRunning(new Date(now.getTime() - interruptedAfter));
    const nodes = orderNodes(await this.store.nodes());
    const nodesById = new Map<string, AutomationNode>(
      nodes.map((node) => [node.id, node]),
    );
    let runs = await this.store.runs(day);
    let changed = true;
    while (changed) {
      changed = false;
      for (const node of nodes) {
        if (runs.some((run) => run.type === node.type)) continue;
        const due = dueAt(node, day, nodesById, runs);
        if (!due || due > now || due < node.timingChangedAt) continue;
        if (decide(node, parentRun(node, day, nodesById, runs)) === 'skip') {
          if (!(await this.store.claim(node.type, day, 'skipped', this.now())))
            continue;
        } else if (!(await this.execute(node, day))) continue;
        changed = true;
        break;
      }
      if (changed) runs = await this.store.runs(day);
    }
    await this.report.setNextChange(nextWindowChange(nodes, runs, now));
  }

  private async execute(node: AutomationNode, day: string) {
    const at = this.now();
    if (!(await this.store.claim(node.type, day, 'running', at))) return false;
    try {
      await this.actions.run(node, day, at);
      await this.store.finish(node.type, day, 'ok', null, this.now());
    } catch (error) {
      await this.store.finish(
        node.type,
        day,
        'error',
        errorMessage(error),
        this.now(),
      );
    }
    return true;
  }

  private async mirrorTimes(nodes: AutomationNode[]) {
    const timeOf = (type: NodeType) => {
      const timing = nodes.find((node) => node.type === type)?.timing;
      return timing?.mode === 'fixed' ? timing.time : null;
    };
    const openTime = timeOf('report_open');
    const lockTime = timeOf('report_lock');
    if (!openTime && !lockTime) return;
    const current = await this.report.window();
    await this.report.setTimes({
      openTime: openTime ?? current.openTime,
      lockTime: lockTime ?? current.lockTime,
    });
  }

  private async buildView(): Promise<AutomationView> {
    const today = dayInVietnam(this.now());
    const [
      chains,
      records,
      placements,
      todayRuns,
      latest,
      linkedAccounts,
      reminders,
    ] = await Promise.all([
      this.store.chains(),
      this.store.nodes(),
      this.store.infoCards(),
      this.store.runs(today),
      this.store.latestRuns(),
      this.actions.linkedAccounts(),
      this.actions.reminders(),
    ]);
    const nodes = records.map(publicNode);
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const runs = nodeTypes.flatMap((type) => {
      const run =
        todayRuns.find((item) => item.type === type) ??
        latest.find((item) => item.type === type);
      return run ? [run] : [];
    });
    const expected: AutomationView['expected'] = {};
    for (const node of nodes)
      expected[node.type] =
        expectedAt(node, today, nodesById, todayRuns)?.toISOString() ?? null;
    return {
      chains,
      nodes,
      infoCards: buildInfoCards(placements, reminders),
      today,
      runs,
      expected,
      systemJobs,
      reminders,
      linkedAccounts,
    };
  }
}
