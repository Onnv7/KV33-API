import { BatchStatus } from '../../../common/constant/enum.constant';

export type Batch = {
  id: string;
  name: string;
  status: BatchStatus;
  createdAt: Date;
  updatedAt: Date;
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
