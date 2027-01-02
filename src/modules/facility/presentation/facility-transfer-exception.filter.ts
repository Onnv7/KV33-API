import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { FacilityTransferError } from '../domain/facility-transfer';

const errors = {
  invalid: ErrorResponseData.FACILITY_TRANSFER_INVALID,
  'not-found': ErrorResponseData.FACILITY_TRANSFER_NOT_FOUND,
  forbidden: ErrorResponseData.FACILITY_TRANSFER_FORBIDDEN,
  conflict: ErrorResponseData.FACILITY_TRANSFER_CONFLICT,
};

@Catch(FacilityTransferError)
export class FacilityTransferExceptionFilter implements ExceptionFilter<FacilityTransferError> {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(error: FacilityTransferError, host: ArgumentsHost) {
    this.filter.catch(new AppError(errors[error.reason]), host);
  }
}
