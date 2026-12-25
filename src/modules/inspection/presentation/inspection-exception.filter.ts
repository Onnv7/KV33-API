import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import {
  InspectionError,
  type InspectionFailure,
} from '../application/inspection-port';

const errorResponses: Record<InspectionFailure, ErrorData> = {
  invalid: ErrorResponseData.DATA_SEND_INVALID,
  'type-unavailable': ErrorResponseData.INSPECTION_TYPE_UNAVAILABLE,
  'schedule-forbidden': ErrorResponseData.INSPECTION_FORBIDDEN,
  reported: ErrorResponseData.INSPECTION_REPORTED,
  unmanaged: ErrorResponseData.INSPECTION_UNMANAGED,
  forbidden: ErrorResponseData.FORBIDDEN,
  'invalid-date': ErrorResponseData.INVALID_INSPECTION_DATE,
  duplicate: ErrorResponseData.INSPECTION_ALREADY_SCHEDULED,
  'account-not-found': ErrorResponseData.USER_NOT_FOUND,
  'account-inactive': ErrorResponseData.ACCOUNT_INACTIVE,
  'batch-closed': ErrorResponseData.INSPECTION_BATCH_CLOSED,
  'facility-unavailable': ErrorResponseData.FACILITY_NOT_FOUND,
  'inspection-not-found': ErrorResponseData.INSPECTION_NOT_FOUND,
};

@Catch(InspectionError)
export class InspectionExceptionFilter implements ExceptionFilter<InspectionError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: InspectionError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
