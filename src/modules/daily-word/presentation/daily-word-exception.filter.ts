import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError } from '../../../shared/http/response.model';
import { DailyWordError } from '../domain/daily-word';

@Catch(DailyWordError, BadRequestException, PayloadTooLargeException)
export class DailyWordExceptionFilter implements ExceptionFilter<
  DailyWordError | BadRequestException | PayloadTooLargeException
> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(
    error: DailyWordError | BadRequestException | PayloadTooLargeException,
    host: ArgumentsHost,
  ) {
    const data =
      error instanceof DailyWordError && error.reason === 'not-found'
        ? ErrorResponseData.DAILY_WORD_NOT_FOUND
        : ErrorResponseData.DAILY_WORD_INVALID;
    const message =
      error instanceof DailyWordError
        ? error.message
        : error instanceof PayloadTooLargeException
          ? 'Vui lòng tải tệp .docx có dung lượng tối đa 5 MB.'
          : data.subErrorMessage;
    this.handler.catch(
      new AppError({
        ...data,
        errorMessage: message,
        subErrorMessage: message,
      }),
      host,
    );
  }
}
