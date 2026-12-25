import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { AccountError, type AccountFailure } from '../application/account-port';

const errorResponses: Record<AccountFailure, ErrorData> = {
  missing: ErrorResponseData.USER_NOT_FOUND,
};

@Catch(AccountError)
export class AccountExceptionFilter implements ExceptionFilter<AccountError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: AccountError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
