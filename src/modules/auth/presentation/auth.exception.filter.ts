import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';

import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { AuthError } from '../application/auth-port';

@Catch(AuthError)
export class AuthExceptionFilter implements ExceptionFilter<AuthError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: AuthError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(ErrorResponseData[error.reason]), host);
  }
}
