import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { NoPreviousBatchError } from '../application/facility-batch-service';
import { FacilityError, facilityErrorData } from '../domain/facility-error';

@Catch(FacilityError, NoPreviousBatchError)
export class FacilityExceptionFilter implements ExceptionFilter<
  FacilityError | NoPreviousBatchError
> {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(error: FacilityError | NoPreviousBatchError, host: ArgumentsHost) {
    this.filter.catch(
      new AppError(
        error instanceof FacilityError
          ? facilityErrorData[error.reason]
          : ErrorResponseData.NO_PREVIOUS_BATCH,
      ),
      host,
    );
  }
}
