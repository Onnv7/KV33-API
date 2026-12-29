import type { SumColumn } from '../../table-column/domain/sum-columns';
import type { LastUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type {
  ColumnFacetRows,
  FacetFilters,
  Facets,
} from '../../report/application/facets';
import type {
  PageQuery,
  ReportPage,
  StoredSchedule,
  SummaryQuery,
} from '../../report/application/report-port';
import type { ReportClock } from '../../report/domain/report-rules';
import type { CustomValues } from '../../table-column/domain/table-column';
import type { PenaltyFailure, PenaltyInput } from '../domain/penalty-rules';

export class PenaltyError extends Error {
  constructor(readonly reason: PenaltyFailure) {
    super(reason);
  }
}

export type PenaltyListQuery = PageQuery &
  FacetFilters &
  Partial<Pick<SummaryQuery, 'from' | 'to'>>;

export type StoredPenalty = {
  inspectionId: string;
  facilityValues: CustomValues | null;
  facility: StoredSchedule['facility'] & {
    field: string | null;
    industry: string | null;
  };
  inspectionType: StoredSchedule['type'];
  officerId: string;
  officerName: string;
  inspectionReportedOn: string;
  penaltyReportedOn: string;
  customValues: CustomValues | null;
  sourceSnapshot: Record<
    string,
    import('../../table-column/domain/table-column').CustomValue | null
  > | null;
  lastUpdate: LastUpdate | null;
};

export type PenaltyTotals = {
  penalties: number;
  facilities: number;
  sums: Record<string, number>;
};

export type PenaltySummary = PenaltyTotals & {
  byDay: (PenaltyTotals & { day: string })[];
  facets: Facets<PenaltyTotals>;
  columnFacets: ColumnFacetRows<PenaltyTotals>[];
  sumColumns: SumColumn[];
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
