import { Injectable } from '@nestjs/common';
import { DataSource, In, LessThan, Not, QueryFailedError } from 'typeorm';
import { AutomationChainEntity } from '../../../database/entities/automation-chain.entity';
import { AutomationInfoCardEntity } from '../../../database/entities/automation-info-card.entity';
import { AutomationNodeEntity } from '../../../database/entities/automation-node.entity';
import { AutomationRunEntity } from '../../../database/entities/automation-run.entity';
import type { AutomationStore } from '../application/automation-port';
import {
  nodeTypes,
  withWeekdays,
  type AutomationChain,
  type AutomationRun,
  type InfoCardPlacement,
  type NodeRecord,
  type NodeType,
} from '../domain/automation';

function toChain(entity: AutomationChainEntity): AutomationChain {
  return {
    id: entity.id,
    name: entity.name,
    x: entity.x,
    y: entity.y,
    width: entity.width,
    height: entity.height,
    collapsed: entity.collapsed,
  };
}

function toRun(entity: AutomationRunEntity): AutomationRun {
  return {
    type: entity.type,
    day: entity.day,
    status: entity.status,
    error: entity.error,
    startedAt: entity.startedAt.toISOString(),
    finishedAt: entity.finishedAt?.toISOString() ?? null,
  };
}

function toRecord(entity: AutomationNodeEntity): NodeRecord {
  return {
    id: entity.id,
    type: entity.type,
    chainId: entity.chainId,
    enabled: entity.enabled,
    runOnFailure: entity.runOnFailure,
    timing: withWeekdays(entity.timing),
    config: entity.config,
    x: entity.x,
    y: entity.y,
    timingChangedAt: entity.timingChangedAt,
  };
}

function isDuplicate(error: unknown) {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === 'ER_DUP_ENTRY'
  );
}

@Injectable()
export class TypeOrmAutomationStore implements AutomationStore {
  constructor(private readonly dataSource: DataSource) {}

  async nodes() {
    const rows = await this.dataSource.manager.find(AutomationNodeEntity, {
      order: { y: 'ASC', x: 'ASC' },
    });
    return rows.map(toRecord);
  }

  async chains() {
    const rows = await this.dataSource.manager.find(AutomationChainEntity, {
      order: { y: 'ASC', x: 'ASC' },
    });
    return rows.map(toChain);
  }

  async saveGraph(
    chains: AutomationChain[],
    nodes: NodeRecord[],
    actorId: string,
    infoCards?: InfoCardPlacement[],
  ) {
    const updatedBy = { id: actorId };
    await this.dataSource.transaction(async (manager) => {
      if (infoCards)
        await manager
          .createQueryBuilder()
          .delete()
          .from(AutomationInfoCardEntity)
          .execute();
      await manager
        .createQueryBuilder()
        .delete()
        .from(AutomationNodeEntity)
        .execute();
      const stale = manager
        .createQueryBuilder()
        .delete()
        .from(AutomationChainEntity);
      const ids = chains.map((chain) => chain.id);
      await (ids.length ? stale.where({ id: Not(In(ids)) }) : stale).execute();
      if (chains.length)
        await manager.save(
          AutomationChainEntity,
          chains.map((chain) => ({ ...chain, updatedBy })),
        );
      if (nodes.length)
        await manager.insert(
          AutomationNodeEntity,
          nodes.map((node) => ({ ...node, updatedBy })),
        );
      if (infoCards?.length)
        await manager.insert(AutomationInfoCardEntity, infoCards);
    });
  }

  async infoCards(): Promise<InfoCardPlacement[]> {
    const rows = await this.dataSource.manager.find(AutomationInfoCardEntity);
    return rows.map(({ key, chainId, x, y }) => ({ key, chainId, x, y }));
  }

  async runs(day: string) {
    const rows = await this.dataSource.manager.findBy(AutomationRunEntity, {
      day,
    });
    return rows.map(toRun);
  }

  async latestRuns() {
    const rows = await Promise.all(
      nodeTypes.map((type) =>
        this.dataSource.manager.findOne(AutomationRunEntity, {
          where: { type },
          order: { day: 'DESC' },
        }),
      ),
    );
    return rows.flatMap((row) => (row ? [toRun(row)] : []));
  }

  async claim(
    type: NodeType,
    day: string,
    status: 'running' | 'skipped',
    at: Date,
  ) {
    try {
      await this.dataSource.manager.insert(AutomationRunEntity, {
        type,
        day,
        status,
        error: null,
        startedAt: at,
        finishedAt: status === 'skipped' ? at : null,
      });
      return true;
    } catch (error) {
      if (isDuplicate(error)) return false;
      throw error;
    }
  }

  async finish(
    type: NodeType,
    day: string,
    status: 'ok' | 'error',
    error: string | null,
    at: Date,
  ) {
    await this.dataSource.manager.update(
      AutomationRunEntity,
      { type, day },
      { status, error: error?.slice(0, 1000) ?? null, finishedAt: at },
    );
  }

  async clearRuns(types: NodeType[], day: string) {
    if (types.length === 0) return;
    await this.dataSource.manager.delete(AutomationRunEntity, {
      type: In(types),
      day,
    });
  }

  async expireRunning(before: Date) {
    await this.dataSource.manager.update(
      AutomationRunEntity,
      { status: 'running', startedAt: LessThan(before) },
      { status: 'error', error: 'Bị gián đoạn', finishedAt: before },
    );
  }
}
