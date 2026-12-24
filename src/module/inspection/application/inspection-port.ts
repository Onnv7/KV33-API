import type {
  FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';
import type { StoredInspectionSchedule } from '../domain/inspection-schedule';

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

export type RegistrationEntry = {
  facilityId: string;
  day: string;
  note?: string;
};

export type RegistrationCommand = {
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
  | 'invalid-date'
  | 'duplicate'
  | 'account-not-found'
  | 'account-inactive'
  | 'batch-closed'
  | 'facility-unavailable'
  | 'inspection-not-found';

export interface InspectionStore {
  findRegistrationBatch(): Promise<{ id: string; name: string } | null>;
  list(
    query: InspectionListQuery,
    today: string,
  ): Promise<{
    schedules: StoredInspectionSchedule[];
    totalItems: number;
  }>;
  register(command: RegistrationCommand): Promise<void>;
  saveReport(report: InspectionReport, today: string): Promise<void>;
}

export class InspectionError extends Error {
  constructor(readonly reason: InspectionFailure) {
    super(reason);
  }
}
