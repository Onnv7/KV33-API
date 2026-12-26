import type { OwnerType } from '../../../shared/domain/enums';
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
  Partial<Pick<SummaryQuery, 'from' | 'to'>> & {
    group?: '1' | '2' | 'none';
    ownerType?: OwnerType | 'none';
    typeId?: string;
  };

export type StoredPenalty = PenaltyFields & {
  inspectionId: string;
  facility: Omit<StoredSchedule['facility'], 'inAppendix7'>;
  inspectionType: StoredSchedule['type'];
  violationDescription: string;
  officerId: string;
  officerName: string;
  inspectionReportedOn: string;
  penaltyReportedOn: string;
  lastUpdate: LastUpdate | null;
};

export type PenaltyTotals = Omit<PenaltyFields, 'violationDescription'> & {
  penalties: number;
  facilities: number;
};

export type PenaltySummary = PenaltyTotals & {
  byGroup: (PenaltyTotals & { group: 1 | 2 | null })[];
  byType: (PenaltyTotals & { id: string; name: string })[];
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
