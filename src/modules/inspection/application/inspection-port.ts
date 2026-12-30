import type { ScheduleSort } from '../domain/schedule-sort';
import type { InspectionStatus } from '../../../shared/domain/enums';
import type { CustomValueChanges } from '../../table-column/domain/table-column';
import type {
  Actor,
  StatisticsRow,
  ScheduleChange,
  StoredInspectionSchedule,
} from '../domain/inspection-schedule';

import type { ImportEntry, ImportError } from '../domain/inspection-import';
export type ImportCommand = { dryRun: boolean; entries: ImportEntry[] };
type ImportResult = { created: number; errors: ImportError[] };
export type InspectionListQuery = ScheduleSort & {
  ward?: string[];
  type?: string[];
  officer?: string[];
  columns?: string[];
  source?: string[];
  page: number;
  pageSize: number;
  accountId?: string;
  ids?: string[];
  key?: string;
  from?: string;
  to?: string;
  statuses?: InspectionStatus[];
  newestFirst?: boolean;
};

export type StatisticsQuery = { from: string; to: string; accountId?: string };
type RegistrationEntry = {
  facilityId: string;
  day: string;
  note?: string;
  scheduleValues?: CustomValueChanges;
};

export type RegistrationCommand = {
  actorId: string;
  admin: boolean;
  accountId: string;
  typeId: string;
  entries: RegistrationEntry[];
};

export type InspectionFailure =
  | 'type-unavailable'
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
}

export class InspectionError extends Error {
  constructor(readonly reason: InspectionFailure) {
    super(reason);
  }
}
