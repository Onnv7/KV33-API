export type FacilityFailure =
  | 'industry-not-found'
  | 'batch-not-found'
  | 'invalid-data'
  | 'record-status-flow'
  | 'record-carried-over'
  | 'batch-closed'
  | 'appendix-not-found'
  | 'facility-not-found'
  | 'officer-not-found'
  | 'forbidden'
  | 'cannot-delete';

export class FacilityError extends Error {
  constructor(readonly reason: FacilityFailure) {
    super(reason);
  }
}
