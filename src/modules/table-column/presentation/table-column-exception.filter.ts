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
  'duplicate-value': ErrorResponseData.TABLE_COLUMN_DUPLICATE_VALUE,
  'rows-duplicated': ErrorResponseData.TABLE_COLUMN_ROWS_DUPLICATED,
  'rows-out-of-range': ErrorResponseData.TABLE_COLUMN_ROWS_OUT_OF_RANGE,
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
    if (error.label && error.reason === 'duplicate-value') {
      response.subErrorMessage = `Cột “${error.label}”: giá trị “${error.conflicts[0]}” đã có ở dòng khác.`;
    }
    if (error.reason === 'rows-duplicated') {
      response.subErrorMessage = `Cột “${error.label}” đang có giá trị trùng: ${error.conflicts.join(', ')}.`;
    }
    if (error.reason === 'rows-out-of-range') {
      response.subErrorMessage = `Cột “${error.label}” đang có ${error.conflicts[0]} dòng nằm ngoài giới hạn.`;
    }
    if (error.detail) response.subErrorMessage = error.detail;
    if (error.officerId) {
      response.subErrorMessage = `${response.subErrorMessage} (Mã cán bộ: ${error.officerId})`;
    }
    this.handler.catch(
      new AppError({ ...response, errorMessage: response.subErrorMessage }),
      host,
    );
  }
}
