import { BatchStatus } from '../../../common/constant/enum.constant';
import {
  assertBatchCanBeCreated,
  assertBatchCanBeDeleted,
  assertBatchCanBeUpdated,
  BatchError,
} from './batch';

describe('Batch rules', () => {
  it('allows creation once all existing batches are closed', () => {
    expect(() => assertBatchCanBeCreated([BatchStatus.CLOSED])).not.toThrow();
    expect(() =>
      assertBatchCanBeCreated([BatchStatus.CLOSED, BatchStatus.OPEN]),
    ).toThrow(new BatchError('open-batch-exists'));
  });

  it('allows updating an open batch and rejects updating a closed batch', () => {
    expect(() =>
      assertBatchCanBeUpdated({ status: BatchStatus.OPEN }),
    ).not.toThrow();
    expect(() =>
      assertBatchCanBeUpdated({ status: BatchStatus.CLOSED }),
    ).toThrow(new BatchError('batch-closed'));
  });

  it('allows deleting a batch only if it has no associated facilities', () => {
    expect(() => assertBatchCanBeDeleted(0)).not.toThrow();
    expect(() => assertBatchCanBeDeleted(1)).toThrow(
      new BatchError('batch-has-facilities'),
    );
  });
});
