import type {
  FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';
import type {
  Actor,
  StatisticsRow,
  ScheduleChange,
  StoredInspectionSchedule,
} from '../domain/inspection-schedule';

import type { ImportEntry, ImportError } from '../domain/inspection-import';
export type ImportCommand = { dryRun: boolean; entries: ImportEntry[] };
export type ImportResult = { created: number; errors: ImportError[] };
export type InspectionListQuery = {
  page: number;
  pageSize: number;
  accountId?: string;
  key?: string;
  from?: string;
  to?: string;
  statuses?: InspectionStatus[];
  newestFirst?: boolean;
};

export type StatisticsQuery = { from: string; to: string; accountId?: string };
export type RegistrationEntry = {
  facilityId: string;
  day: string;
  note?: string;
};

export type RegistrationCommand = {
  actorId: string;
  admin: boolean;
  accountId: string;
  type: InspectionType;
  entries: RegistrationEntry[];
};

export type InspectionReport = {
  inspectionId: string;
  accountId: string;
  inspectedOn?: string;
  hasInsurance: boolean;
  facilityStatus: FacilityStatus;
  guidelineCount: number;
  note?: string;
};

export type InspectionFailure =
  | 'forbidden'
  | 'invalid'
  | 'schedule-forbidden'
  | 'reported'
  | 'unmanaged'
  | 'invalid-date'
  | 'duplicate'
  | 'account-not-found'
  | 'account-inactive'
  | 'batch-closed'
  | 'facility-unavailable'
  | 'inspection-not-found';

export interface InspectionStore {
  statistics(query: StatisticsQuery): Promise<StatisticsRow[]>;
  officers(): Promise<{ id: string; fullName: string }[]>;
  findRegistrationBatch(): Promise<{ id: string; name: string } | null>;
  list(
    query: InspectionListQuery,
    today: string,
  ): Promise<{
    schedules: StoredInspectionSchedule[];
    totalItems: number;
  }>;
  updateSchedule(
    actor: Actor,
    id: string,
    change: ScheduleChange,
  ): Promise<void>;
  deleteSchedule(actor: Actor, id: string): Promise<void>;
  importSchedules(actor: Actor, command: ImportCommand): Promise<ImportResult>;
  register(command: RegistrationCommand): Promise<void>;
  saveReport(
    actorId: string,
    report: InspectionReport,
    today: string,
  ): Promise<void>;
}

export class InspectionError extends Error {
  constructor(readonly reason: InspectionFailure) {
    super(reason);
  }
}
