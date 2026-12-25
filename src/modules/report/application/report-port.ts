import type {
  FacilityStatus,
  InspectionType,
  OwnerType,
} from '../../../shared/domain/enums';
import type { LastUpdate } from '../../../shared/domain/last-update';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { ReportClock, ReportFailure } from '../domain/report-rules';
import type {
  AgencyVisits,
  ReportGroup,
  ScheduleGroup,
} from '../domain/report-summary';
import type { WindowSettings } from '../domain/report-window';

export type Agency = { id: string; name: string };

export type ReportFields = {
  inspectedOn: string;
  facilityStatus: FacilityStatus;
  insuranceRequired: boolean;
  hasInsurance: boolean;
  coordinatingAgencyIds: string[];
  guidelineCount: number;
  note?: string | null;
};

export class ReportError extends Error {
  constructor(readonly reason: ReportFailure) {
    super(reason);
  }
}

export type SummaryQuery = { from: string; to: string; officerId?: string };
export type PendingQuery = {
  page: number;
  pageSize: number;
  officerId?: string;
  keyword?: string;
};
export type ReportListQuery = PendingQuery &
  Partial<Pick<SummaryQuery, 'from' | 'to'>> & { onlyLate?: boolean };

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
  type: InspectionType | null;
  scheduledOn: string | null;
  postponed: boolean;
};

export type StoredReport = StoredSchedule & {
  inspectedOn: string | null;
  reportedOn: string;
  facilityStatus: FacilityStatus | null;
  insuranceRequired: boolean | null;
  hasInsurance: boolean | null;
  coordinatingAgencies: Agency[];
  guidelineCount: number | null;
  note: string | null;
  hasPenalty: boolean;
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
    agencies: AgencyVisits[];
  }>;
  findAgencies(): Promise<Agency[]>;
  addAgency(name: string): Promise<void>;
  renameAgency(id: string, name: string): Promise<void>;
  retireAgency(id: string): Promise<void>;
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
