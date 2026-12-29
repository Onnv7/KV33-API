import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import {
  IndustryError,
  type IndustryFailure,
} from '../application/industry-port';

const errorResponses: Record<IndustryFailure, ErrorData> = {
  missing: ErrorResponseData.FIELD_NOT_FOUND,
  invalid: ErrorResponseData.DATA_SEND_INVALID,
  'not-found': ErrorResponseData.DATA_SEND_INVALID,
  duplicate: ErrorResponseData.INDUSTRY_LIST_DUPLICATED,
  'in-use': ErrorResponseData.INDUSTRY_LIST_IN_USE,
};

@Catch(IndustryError)
export class IndustryExceptionFilter implements ExceptionFilter<IndustryError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: IndustryError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
