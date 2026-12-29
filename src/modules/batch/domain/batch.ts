import {
  BatchStatus,
  FacilityRecordStatus,
} from '../../../shared/domain/enums';

export type Batch = {
  id: string;
  name: string;
  number: number | null;
  note: string | null;
  status: BatchStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type FacilityRecord = {
  facilityId: string;
  officerId: string | null;
  status: FacilityRecordStatus;
};

export type BatchFailure =
  | 'open-batch-exists'
  | 'batch-not-found'
  | 'batch-closed'
  | 'batch-has-facilities';

export class BatchError extends Error {
  constructor(readonly reason: BatchFailure) {
    super(reason);
  }
}

export function assertBatchCanBeCreated(statuses: BatchStatus[]) {
  if (statuses.includes(BatchStatus.OPEN)) {
    throw new BatchError('open-batch-exists');
  }
}

// Ended records stay in the old batch; the rest continue with the same officer.
export function carryOverRecords(previous: FacilityRecord[]): FacilityRecord[] {
  return previous
    .filter(({ status }) => status !== FacilityRecordStatus.ENDED)
    .map((record) => ({ ...record, status: FacilityRecordStatus.ACTIVE }));
}

export function assertBatchCanBeUpdated(batch: { status: BatchStatus } | null) {
  if (!batch) throw new BatchError('batch-not-found');
  if (batch.status === BatchStatus.CLOSED) {
    throw new BatchError('batch-closed');
  }
}

export function assertBatchCanBeDeleted(facilityCount: number | null) {
  if (facilityCount === null) throw new BatchError('batch-not-found');
  if (facilityCount > 0) throw new BatchError('batch-has-facilities');
}
