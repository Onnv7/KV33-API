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
import type { WindowSettings } from '../domain/report-window';
import {
  queryPending,
  queryReportGroups,
  queryReports,
} from './report-queries';
import {
  addAgency,
  findActiveAgencies,
  renameAgency,
  retireAgency,
} from './agency-queries';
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

  findAgencies() {
    return findActiveAgencies(this.dataSource.manager);
  }

  addAgency(name: string) {
    return addAgency(this.dataSource.manager, name);
  }

  renameAgency(id: string, name: string) {
    return renameAgency(this.dataSource.manager, id, name);
  }

  retireAgency(id: string) {
    return retireAgency(this.dataSource.manager, id);
  }

  findWindow(): Promise<WindowSettings | null> {
    return this.dataSource.manager.findOneBy(ReportWindowEntity, {
      id: WINDOW_ID,
    });
  }

  async saveWindow(actorId: string, settings: WindowSettings) {
    const { openTime, lockTime, manualOpen, manualAt } = settings;
    await this.dataSource.manager.upsert(
      ReportWindowEntity,
      {
        id: WINDOW_ID,
        openTime,
        lockTime,
        manualOpen,
        manualAt,
        editedBy: { id: actorId },
      },
      ['id'],
    );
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
