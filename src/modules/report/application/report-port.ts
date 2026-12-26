import type {
  PenaltyFields,
  PenaltyInput,
} from '../../penalty/domain/penalty-rules';
import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';
import type { FacilityStatus, OwnerType } from '../../../shared/domain/enums';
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
import type { ColumnFacetRows, FacetFilters, Facets } from './facets';

export type CatalogItem = { id: string; name: string };

export type ReportFields = {
  facilityStatus: FacilityStatus;
  insuranceRequired: boolean;
  hasInsurance: boolean;
  coordinatingAgencyIds: string[];
  guidelineCount: number;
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
  officerId?: string;
};
export type ReportFacetTotals = {
  visits: number;
  facilities: number;
  guidelineCount: number;
};
export type PendingQuery = {
  page: number;
  pageSize: number;
  officerId?: string;
  keyword?: string;
};
export type ReportListQuery = PendingQuery &
  FacetFilters &
  Partial<Pick<SummaryQuery, 'from' | 'to'>> & {
    onlyLate?: boolean;
    withoutPenalty?: boolean;
  };

export type StoredSchedule = {
  id: string;
  officerId: string;
  officerName: string;
  facility: {
    id: string;
    name: string;
    address: string;
    ward: string;
    pc07RecordCode: string | null;
    ownerType: OwnerType | null;
    group: 1 | 2 | null;
    inAppendix7: boolean;
  };
  type: CatalogItem;
  scheduledOn: string | null;
  postponed: boolean;
};

export type StoredReport = StoredSchedule & {
  reportedOn: string;
  facilityStatus: FacilityStatus | null;
  insuranceRequired: boolean | null;
  hasInsurance: boolean | null;
  coordinatingAgencies: CatalogItem[];
  guidelineCount: number | null;
  note: string | null;
  hasPenalty: boolean;
  customValues: CustomValues | null;
  penalty:
    | (PenaltyFields & {
        reportedOn: string;
        violationDescription: string;
        customValues: CustomValues | null;
      })
    | null;
  lastUpdate: LastUpdate;
};

export type ReportPage<T> = { items: T[]; totalItems: number };

export interface ReportStore {
  pending(
    query: PendingQuery,
    today: string,
  ): Promise<ReportPage<StoredSchedule>>;
  list(query: ReportListQuery): Promise<ReportPage<StoredReport>>;
  groups(
    query: SummaryQuery,
    today: string,
  ): Promise<{
    reports: ReportGroup[];
    schedules: ScheduleGroup[];
    types: CatalogVisits[];
    agencies: CatalogVisits[];
    days: DayVisits[];
    facets: Facets<ReportFacetTotals>;
    columnFacets: ColumnFacetRows<ReportFacetTotals>[];
  }>;
  findWindow(): Promise<WindowSettings | null>;
  saveWindow(actorId: string, settings: WindowSettings): Promise<void>;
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
