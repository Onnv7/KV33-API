import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReportWindowEntity } from '../../../database/entities/report-window.entity';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type {
  PendingQuery,
  ReportFields,
  ReportListQuery,
  ReportStore,
  SummaryQuery,
} from '../application/report-port';
import type { ReportClock } from '../domain/report-rules';
import { defaultWindow, type WindowSettings } from '../domain/report-window';
import {
  queryPending,
  queryReportGroups,
  queryReports,
} from './report-queries';
import { removeReport, saveReport, setPostponed } from './report-writes';

const WINDOW_ID = 1;

@Injectable()
export class TypeOrmReportStore implements ReportStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  pending(query: PendingQuery, today: string) {
    return queryPending(this.dataSource.manager, query, today);
  }

  list(query: ReportListQuery) {
    return queryReports(this.dataSource.manager, query);
  }

  groups(query: SummaryQuery, today: string) {
    return queryReportGroups(this.dataSource.manager, query, today);
  }

  findWindow(): Promise<WindowSettings | null> {
    return this.dataSource.manager.findOneBy(ReportWindowEntity, {
      id: WINDOW_ID,
    });
  }

  async updateWindow(changes: Partial<WindowSettings>, actorId?: string) {
    const editor = actorId === undefined ? {} : { editedBy: { id: actorId } };
    await this.dataSource.transaction(async (manager) => {
      const exists = await manager.existsBy(ReportWindowEntity, {
        id: WINDOW_ID,
      });
      if (exists) {
        await manager.update(
          ReportWindowEntity,
          { id: WINDOW_ID },
          { ...changes, ...editor },
        );
        return;
      }
      await manager.insert(ReportWindowEntity, {
        ...defaultWindow,
        ...changes,
        ...editor,
        id: WINDOW_ID,
      });
    });
  }

  save(
    actor: Actor,
    inspectionId: string,
    fields: ReportFields,
    clock: ReportClock,
  ) {
    const { manager } = this.dataSource;
    return saveReport(manager, actor, inspectionId, fields, clock);
  }

  setPostponed(
    actor: Actor,
    inspectionId: string,
    postponed: boolean,
    clock: ReportClock,
  ) {
    const { manager } = this.dataSource;
    return setPostponed(manager, actor, inspectionId, postponed, clock);
  }

  remove(
    actor: Actor,
    inspectionId: string,
    withPenalty: boolean,
    clock: ReportClock,
  ) {
    const { manager } = this.dataSource;
    return removeReport(manager, actor, inspectionId, withPenalty, clock);
  }
}
