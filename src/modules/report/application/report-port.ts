import type { ReportedFacility } from '../domain/reported-facility';
import type { SumColumn } from '../../table-column/domain/sum-columns';
import type { PenaltyInput } from '../../penalty/domain/penalty-rules';
import type {
  CustomValueChanges,
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';
import type { LastUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { ReportClock, ReportFailure } from '../domain/report-rules';
import type {
  CatalogVisits,
  DayVisits,
  ReportGroup,
  ScheduleGroup,
} from '../domain/report-summary';
import type { WindowSettings } from '../domain/report-window';
import type { ColumnFacetRows, FacetFilters, Facets, YesNo } from './facets';

export type CatalogItem = { id: string; name: string };

export type ReportFields = {
  facilityStatus?: string;
  appendix2?: string | null;
  updateFacility?: boolean;
  insuranceRequired: boolean;
  note?: string | null;
  penalty?: PenaltyInput;
  customValues?: CustomValueChanges;
};

export class ReportError extends Error {
  constructor(readonly reason: ReportFailure) {
    super(reason);
  }
}

export type SummaryQuery = FacetFilters & {
  from: string;
  to: string;
  officerId?: string[];
};
export type ReportFacetTotals = {
  visits: number;
  facilities: number;
  sums: Record<string, number>;
};
export type PageQuery = {
  page: number;
  pageSize: number;
  officerId?: string[];
  keyword?: string;
};
export const scheduleStates = ['pending', 'postponed'] as const;
export type ScheduleState = (typeof scheduleStates)[number];
export const pendingStatuses = ['postponed', 'overdue', 'today'] as const;
export type PendingStatus = (typeof pendingStatuses)[number];

type FacetedReportPage = PageQuery &
  FacetFilters &
  Partial<Pick<SummaryQuery, 'from' | 'to'>>;

export type PendingQuery = FacetedReportPage & {
  state?: ScheduleState;
  pendingStatus?: PendingStatus[];
};

export type ReportListQuery = FacetedReportPage & {
  onlyLate?: boolean;
  withoutPenalty?: boolean;
  penalty?: YesNo[];
  postponed?: YesNo[];
  facilityStatus?: string[];
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  text?: string[];
};

export type StoredSchedule = {
  id: string;
  officerId: string;
  officerName: string;
  facility: ReportedFacility;
  facilityValues: CustomValues | null;
  facilityStatus: { id: string; label: string } | null;
  type: CatalogItem;
  scheduledOn: string | null;
  postponed: boolean;
};

export type StoredReport = StoredSchedule & {
  reportedOn: string;
  insuranceRequired: boolean | null;
  note: string | null;
  hasPenalty: boolean;
  customValues: CustomValues | null;
  sourceSnapshot: Record<
    string,
    import('../../table-column/domain/table-column').CustomValue | null
  > | null;
  penalty: {
    reportedOn: string;
    customValues: CustomValues | null;
    sourceSnapshot: Record<
      string,
      import('../../table-column/domain/table-column').CustomValue | null
    > | null;
  } | null;
  lastUpdate: LastUpdate;
};

export type StoredPendingSchedule = StoredSchedule & {
  reportedOn?: string | null;
};

export type ReportPage<T> = { items: T[]; totalItems: number };

export interface ReportStore {
  pending(
    query: PendingQuery,
    today: string,
  ): Promise<ReportPage<StoredPendingSchedule>>;
  list(query: ReportListQuery): Promise<ReportPage<StoredReport>>;
  groups(
    query: SummaryQuery,
    today: string,
  ): Promise<{
    reports: ReportGroup[];
    schedules: ScheduleGroup[];
    types: CatalogVisits[];
    sumColumns: SumColumn[];
    insuranceAvailable: boolean;
    facilityStatusColumn: TableColumn | null;
    days: DayVisits[];
    facets: Facets<ReportFacetTotals>;
    columnFacets: ColumnFacetRows<ReportFacetTotals>[];
  }>;
  findWindow(): Promise<WindowSettings | null>;
  updateWindow(
    changes: Partial<WindowSettings>,
    actorId?: string,
  ): Promise<void>;
  save(
    actor: Actor,
    inspectionId: string,
    fields: ReportFields,
    clock: ReportClock,
  ): Promise<void>;
  setPostponed(
    actor: Actor,
    inspectionId: string,
    postponed: boolean,
    clock: ReportClock,
  ): Promise<void>;
  remove(
    actor: Actor,
    inspectionId: string,
    withPenalty: boolean,
    clock: ReportClock,
  ): Promise<void>;
}
