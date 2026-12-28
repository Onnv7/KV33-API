import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import { ErrorCode, ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { FiguresError } from '../application/figures-port';
import type { FiguresFailure } from '../domain/figures-rules';

const errors: Record<
  FiguresFailure,
  { errorCode: ErrorCode; subErrorCode: number; message: string }
> = {
  forbidden: {
    errorCode: ErrorCode.FORBIDDEN,
    subErrorCode: 754,
    message: 'Bạn không có quyền với dòng số liệu này.',
  },
  locked: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    subErrorCode: 755,
    message: 'Đã hết giờ nhập hoặc dòng không thuộc ngày hôm nay.',
  },
  invalid: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 756,
    message: 'Dữ liệu số liệu ngày không hợp lệ.',
  },
};

@Catch(FiguresError, AppError, BadRequestException)
export class FiguresExceptionFilter implements ExceptionFilter<
  FiguresError | AppError | BadRequestException
> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(
    error: FiguresError | AppError | BadRequestException,
    host: ArgumentsHost,
  ) {
    if (
      error instanceof AppError &&
      error.errorData !== ErrorResponseData.FORBIDDEN
    ) {
      this.handler.catch(error, host);
      return;
    }
    let reason: FiguresFailure = 'forbidden';
    if (error instanceof FiguresError) reason = error.reason;
    if (error instanceof BadRequestException) reason = 'invalid';
    const { message, ...codes } = errors[reason];
    this.handler.catch(
      new AppError({
        ...codes,
        errorMessage: message,
        subErrorMessage: message,
      }),
      host,
    );
  }
}
