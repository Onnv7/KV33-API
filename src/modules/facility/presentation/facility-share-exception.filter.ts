import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { FacilityShareError } from '../domain/facility-share';

const errors = {
  invalid: ErrorResponseData.FACILITY_SHARE_INVALID,
  'not-found': ErrorResponseData.FACILITY_SHARE_NOT_FOUND,
  expired: ErrorResponseData.FACILITY_SHARE_EXPIRED,
};

@Catch(FacilityShareError)
export class FacilityShareExceptionFilter implements ExceptionFilter<FacilityShareError> {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(error: FacilityShareError, host: ArgumentsHost) {
    this.filter.catch(new AppError(errors[error.reason]), host);
  }
}
