import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import { ErrorCode } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { FiguresRandomError } from '../domain/figures-random';

@Catch(FiguresRandomError, BadRequestException)
export class FiguresRandomExceptionFilter implements ExceptionFilter<
  FiguresRandomError | BadRequestException
> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(error: FiguresRandomError | BadRequestException, host: ArgumentsHost) {
    const known = error instanceof FiguresRandomError;
    const message = known
      ? error.message
      : 'Dữ liệu cấu hình số ngẫu nhiên không hợp lệ.';
    this.handler.catch(
      new AppError({
        errorCode:
          known && error.reason === 'forbidden'
            ? ErrorCode.FORBIDDEN
            : ErrorCode.DATA_SEND_INVALID,
        subErrorCode: 757,
        errorMessage: message,
        subErrorMessage: message,
      }),
      host,
    );
  }
}
