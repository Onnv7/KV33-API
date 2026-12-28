import { ErrorResponseData } from '../../../shared/domain/errors';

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

export const facilityErrorData = {
  'industry-not-found': ErrorResponseData.INDUSTRY_NOT_FOUND,
  'batch-not-found': ErrorResponseData.BATCH_NOT_FOUND,
  'invalid-data': ErrorResponseData.DATA_SEND_INVALID,
  'record-status-flow': ErrorResponseData.FACILITY_RECORD_STATUS_FLOW,
  'record-carried-over': ErrorResponseData.FACILITY_RECORD_CARRIED_OVER,
  'batch-closed': ErrorResponseData.BATCH_CLOSED_CANNOT_UPDATE,
  'appendix-not-found': ErrorResponseData.APPENDIX_FACILITY_NOT_FOUND,
  'facility-not-found': ErrorResponseData.FACILITY_NOT_FOUND,
  'officer-not-found': ErrorResponseData.USER_NOT_FOUND,
  forbidden: ErrorResponseData.FORBIDDEN,
  'cannot-delete': ErrorResponseData.CANT_DELETE_FACILITY,
} satisfies Record<
  FacilityFailure,
  { errorCode: number; errorMessage: string }
>;

export class FacilityError extends Error {
  constructor(readonly reason: FacilityFailure) {
    super(reason);
  }
}
