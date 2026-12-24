import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../common/constant/response.constant';
import { AppExceptionHandlerFilter } from '../../common/filter/exception.filter';
import { AppError } from '../../common/model/response-api.model';
import { NoPreviousBatchError } from './application/facility-batch-service';

@Catch(NoPreviousBatchError)
export class FacilityExceptionFilter implements ExceptionFilter<NoPreviousBatchError> {
  private readonly filter = new AppExceptionHandlerFilter();

  catch(_: NoPreviousBatchError, host: ArgumentsHost) {
    this.filter.catch(new AppError(ErrorResponseData.NO_PREVIOUS_BATCH), host);
  }
}
