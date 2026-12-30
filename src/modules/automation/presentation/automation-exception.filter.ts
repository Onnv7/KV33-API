import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import { ErrorCode } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { AutomationError } from '../domain/automation';

@Catch(AutomationError, BadRequestException)
export class AutomationExceptionFilter implements ExceptionFilter<
  AutomationError | BadRequestException
> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(error: AutomationError | BadRequestException, host: ArgumentsHost) {
    const known = error instanceof AutomationError;
    const message = known ? error.message : 'Dữ liệu lịch chạy không hợp lệ.';
    this.handler.catch(
      new AppError({
        errorCode:
          known && error.reason === 'forbidden'
            ? ErrorCode.FORBIDDEN
            : ErrorCode.DATA_SEND_INVALID,
        subErrorCode: 780,
        errorMessage: message,
        subErrorMessage: message,
      }),
      host,
    );
  }
}
