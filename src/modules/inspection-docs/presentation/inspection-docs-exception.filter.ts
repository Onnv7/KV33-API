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
import { InspectionDocsError } from '../domain/inspection-docs';

type HandledError =
  InspectionDocsError | BadRequestException | PayloadTooLargeException;

@Catch(InspectionDocsError, BadRequestException, PayloadTooLargeException)
export class InspectionDocsExceptionFilter implements ExceptionFilter<HandledError> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(error: HandledError, host: ArgumentsHost) {
    const data =
      error instanceof InspectionDocsError && error.reason === 'forbidden'
        ? ErrorResponseData.INSPECTION_DOCS_FORBIDDEN
        : ErrorResponseData.INSPECTION_DOCS_INVALID;
    const message =
      error instanceof InspectionDocsError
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
