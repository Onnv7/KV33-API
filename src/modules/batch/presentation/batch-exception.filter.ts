import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import {
  AppError,
  type ErrorData,
} from '../../../shared/http/response.model';
import { BatchError, type BatchFailure } from '../domain/batch';

const errorResponses: Record<BatchFailure, ErrorData> = {
  'open-batch-exists': ErrorResponseData.BATCH_OPEN_EXISTED,
  'batch-name-exists': ErrorResponseData.BATCH_NAME_EXISTED,
  'batch-not-found': ErrorResponseData.BATCH_NOT_FOUND,
  'batch-closed': ErrorResponseData.BATCH_CLOSED_CANNOT_UPDATE,
  'batch-has-facilities': ErrorResponseData.BATCH_HAS_FACILITIES,
};

@Catch(BatchError)
export class BatchExceptionFilter implements ExceptionFilter<BatchError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: BatchError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
