import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { NoPreviousBatchError } from '../application/facility-batch-service';
import {
  FacilityError,
  type FacilityFailure,
} from '../application/facility-port';

const errorResponses: Record<FacilityFailure, ErrorData> = {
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
};

@Catch(FacilityError, NoPreviousBatchError)
export class FacilityExceptionFilter implements ExceptionFilter<
  FacilityError | NoPreviousBatchError
> {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(error: FacilityError | NoPreviousBatchError, host: ArgumentsHost) {
    this.filter.catch(
      new AppError(
        error instanceof FacilityError
          ? errorResponses[error.reason]
          : ErrorResponseData.NO_PREVIOUS_BATCH,
      ),
      host,
    );
  }
}
