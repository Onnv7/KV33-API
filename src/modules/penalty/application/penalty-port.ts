import type { LastUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type {
  PendingQuery,
  ReportPage,
  StoredSchedule,
  SummaryQuery,
} from '../../report/application/report-port';
import type { ReportClock } from '../../report/domain/report-rules';
import type { PenaltyFailure, PenaltyFields } from '../domain/penalty-rules';

export class PenaltyError extends Error {
  constructor(readonly reason: PenaltyFailure) {
    super(reason);
  }
}

export type PenaltyListQuery = PendingQuery &
  Partial<Pick<SummaryQuery, 'from' | 'to'>>;

export type StoredPenalty = PenaltyFields & {
  inspectionId: string;
  facility: Omit<StoredSchedule['facility'], 'group' | 'inAppendix7'>;
  officerId: string;
  officerName: string;
  inspectionReportedOn: string;
  penaltyReportedOn: string;
  lastUpdate: LastUpdate | null;
};

export type PenaltyTotals = PenaltyFields & { penalties: number };

export type PenaltySummary = PenaltyTotals & {
  facilities: number;
  byDay: (PenaltyTotals & { day: string })[];
  byOwnerType: (PenaltyTotals & {
    ownerType: StoredPenalty['facility']['ownerType'];
  })[];
  officers: (PenaltyTotals &
    Pick<StoredPenalty, 'officerId' | 'officerName'>)[];
};

export interface PenaltyStore {
  list(query: PenaltyListQuery): Promise<ReportPage<StoredPenalty>>;
  summary(query: SummaryQuery): Promise<PenaltySummary>;
  save(
    actor: Actor,
    inspectionId: string,
    fields: PenaltyFields,
    clock: ReportClock,
  ): Promise<void>;
  remove(actor: Actor, inspectionId: string, clock: ReportClock): Promise<void>;
}
