import type { FacilityStatus } from '../../../shared/domain/enums';
import type { LastUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type {
  ColumnFacetRows,
  FacetFilters,
  Facets,
} from '../../report/application/facets';
import type {
  PendingQuery,
  ReportPage,
  StoredSchedule,
  SummaryQuery,
} from '../../report/application/report-port';
import type { ReportClock } from '../../report/domain/report-rules';
import type { CustomValues } from '../../table-column/domain/table-column';
import type {
  PenaltyFailure,
  PenaltyFields,
  PenaltyInput,
} from '../domain/penalty-rules';

export class PenaltyError extends Error {
  constructor(readonly reason: PenaltyFailure) {
    super(reason);
  }
}

export type PenaltyListQuery = PendingQuery &
  FacetFilters &
  Partial<Pick<SummaryQuery, 'from' | 'to'>>;

export type StoredPenalty = PenaltyFields & {
  inspectionId: string;
  facility: Omit<StoredSchedule['facility'], 'group' | 'inAppendix7'> & {
    appendices: string[];
    field: string | null;
    industry: string | null;
    status: FacilityStatus | null;
  };
  inspectionType: StoredSchedule['type'];
  violationDescription: string;
  officerId: string;
  officerName: string;
  inspectionReportedOn: string;
  penaltyReportedOn: string;
  customValues: CustomValues | null;
  lastUpdate: LastUpdate | null;
};

export type PenaltyTotals = Omit<PenaltyFields, 'violationDescription'> & {
  penalties: number;
  facilities: number;
};

export type PenaltySummary = PenaltyTotals & {
  byDay: (PenaltyTotals & { day: string })[];
  facets: Facets<PenaltyTotals>;
  columnFacets: ColumnFacetRows<PenaltyTotals>[];
};

export interface PenaltyStore {
  list(query: PenaltyListQuery): Promise<ReportPage<StoredPenalty>>;
  summary(query: SummaryQuery): Promise<PenaltySummary>;
  save(
    actor: Actor,
    inspectionId: string,
    fields: PenaltyInput,
    clock: ReportClock,
  ): Promise<void>;
  remove(actor: Actor, inspectionId: string, clock: ReportClock): Promise<void>;
}
