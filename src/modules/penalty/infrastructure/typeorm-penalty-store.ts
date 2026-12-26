import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { SummaryQuery } from '../../report/application/report-port';
import type { ReportClock } from '../../report/domain/report-rules';
import { changeInspection } from '../../report/infrastructure/change-inspection';
import {
  PenaltyError,
  type PenaltyListQuery,
  type PenaltyStore,
} from '../application/penalty-port';
import type { PenaltyInput } from '../domain/penalty-rules';
import { queryPenalties, queryPenaltySummary } from './penalty-queries';
import { removePenalty, writePenalty } from './penalty-persistence';

@Injectable()
export class TypeOrmPenaltyStore implements PenaltyStore {
  constructor(private readonly dataSource: DataSource) {}

  list(query: PenaltyListQuery) {
    return queryPenalties(this.dataSource.manager, query);
  }

  summary(query: SummaryQuery) {
    return queryPenaltySummary(this.dataSource.manager, query);
  }

  save(
    actor: Actor,
    inspectionId: string,
    fields: PenaltyInput,
    clock: ReportClock,
  ) {
    return changeInspection(
      this.dataSource.manager,
      inspectionId,
      () => new PenaltyError('not-found'),
      (manager, inspection, { reportedDay }) =>
        writePenalty(
          manager,
          actor,
          inspection,
          reportedDay,
          fields,
          clock,
          new Date(),
        ),
      fields.customValues !== undefined,
    );
  }

  remove(actor: Actor, inspectionId: string, clock: ReportClock) {
    return changeInspection(
      this.dataSource.manager,
      inspectionId,
      () => new PenaltyError('not-found'),
      (manager, inspection, { reportedDay }) =>
        removePenalty(manager, actor, inspection, reportedDay, clock),
    );
  }
}
