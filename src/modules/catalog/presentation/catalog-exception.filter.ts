import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { CatalogError, type CatalogFailure } from '../application/catalog-port';

const errorResponses: Record<CatalogFailure, ErrorData> = {
  invalid: ErrorResponseData.DATA_SEND_INVALID,
  'not-found': ErrorResponseData.DATA_SEND_INVALID,
  duplicate: ErrorResponseData.CATALOG_NAME_DUPLICATED,
  'in-use': ErrorResponseData.CATALOG_ITEM_IN_USE,
};

@Catch(CatalogError)
export class CatalogExceptionFilter implements ExceptionFilter<CatalogError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: CatalogError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}
