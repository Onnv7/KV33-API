import {
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { NotifyError } from '../domain/notify-settings';

const errors = {
  invalid: ErrorResponseData.NOTIFY_INVALID,
  'not-found': ErrorResponseData.NOTIFY_NOT_FOUND,
  conflict: ErrorResponseData.NOTIFY_CONFLICT,
  provider: ErrorResponseData.NOTIFY_PROVIDER,
};

@Catch(NotifyError)
export class NotifyExceptionFilter implements ExceptionFilter<NotifyError> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(error: NotifyError, host: ArgumentsHost) {
    this.handler.catch(
      new AppError({
        ...errors[error.reason],
        errorMessage: error.message,
        subErrorMessage: error.message,
      }),
      host,
    );
  }
}
