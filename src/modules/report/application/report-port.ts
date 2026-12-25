import type {
  CoordinatingAgency,
  FacilityStatus,
} from '../../../shared/domain/enums';
import type { Actor } from '../../inspection/domain/inspection-schedule';
import type { ReportClock, ReportFailure } from '../domain/report-rules';
import type { WindowSettings } from '../domain/report-window';

export type ReportFields = {
  inspectedOn: string;
  facilityStatus: FacilityStatus;
  insuranceRequired: boolean;
  hasInsurance: boolean;
  coordinatingAgency?: CoordinatingAgency | null;
  guidelineCount: number;
  note?: string | null;
};

export class ReportError extends Error {
  constructor(readonly reason: ReportFailure) {
    super(reason);
  }
}

export interface ReportStore {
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
