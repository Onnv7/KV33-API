import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import { ErrorCode, ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { OutreachError } from '../application/outreach-port';
import type { OutreachFailure } from '../domain/outreach-rules';

const errorResponses: Record<
  OutreachFailure,
  { errorCode: ErrorCode; subErrorCode: number; message: string }
> = {
  forbidden: {
    errorCode: ErrorCode.FORBIDDEN,
    subErrorCode: 750,
    message: 'Bạn không có quyền với dòng tuyên truyền này.',
  },
  locked: {
    errorCode: ErrorCode.FLOW_INCORRECT,
    subErrorCode: 751,
    message: 'Đã hết giờ nhập hoặc dòng không thuộc ngày hôm nay.',
  },
  'not-found': {
    errorCode: ErrorCode.NOT_FOUND,
    subErrorCode: 752,
    message: 'Không tìm thấy dòng tuyên truyền.',
  },
  invalid: {
    errorCode: ErrorCode.DATA_SEND_INVALID,
    subErrorCode: 753,
    message: 'Dữ liệu tuyên truyền không hợp lệ.',
  },
};

@Catch(OutreachError, AppError, BadRequestException)
export class OutreachExceptionFilter implements ExceptionFilter<
  OutreachError | AppError | BadRequestException
> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(
    error: OutreachError | AppError | BadRequestException,
    host: ArgumentsHost,
  ) {
    if (
      error instanceof AppError &&
      error.errorData !== ErrorResponseData.FORBIDDEN
    ) {
      this.handler.catch(error, host);
      return;
    }
    let reason: OutreachFailure = 'forbidden';
    if (error instanceof OutreachError) reason = error.reason;
    if (error instanceof BadRequestException) reason = 'invalid';
    const { message, ...codes } = errorResponses[reason];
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
