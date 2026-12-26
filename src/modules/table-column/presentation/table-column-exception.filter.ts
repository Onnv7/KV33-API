import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
} from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/domain/errors';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import {
  TableColumnError,
  type TableColumnFailure,
} from '../domain/table-column';

const errors: Record<TableColumnFailure, Omit<ErrorData, 'errorMessage'>> = {
  'not-found': ErrorResponseData.TABLE_COLUMN_NOT_FOUND,
  invalid: ErrorResponseData.TABLE_COLUMN_INVALID,
  duplicate: ErrorResponseData.TABLE_COLUMN_DUPLICATE,
  'in-use': ErrorResponseData.TABLE_COLUMN_IN_USE,
  builtin: ErrorResponseData.TABLE_COLUMN_BUILTIN,
  'invalid-value': ErrorResponseData.TABLE_COLUMN_INVALID_VALUE,
  'required-value': ErrorResponseData.TABLE_COLUMN_REQUIRED_VALUE,
};

@Catch(TableColumnError)
export class TableColumnExceptionFilter implements ExceptionFilter<TableColumnError> {
  private readonly handler = new AppExceptionHandlerFilter();

  catch(error: TableColumnError, host: ArgumentsHost) {
    const response = { ...errors[error.reason] };
    if (error.label && error.reason === 'invalid-value') {
      response.subErrorMessage = `Giá trị của cột “${error.label}” không hợp lệ.`;
    }
    if (error.label && error.reason === 'required-value') {
      response.subErrorMessage = `Vui lòng nhập giá trị cho cột “${error.label}”.`;
    }
    this.handler.catch(
      new AppError({ ...response, errorMessage: response.subErrorMessage }),
      host,
    );
  }
}
