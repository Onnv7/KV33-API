import type { Response } from 'express';
import { ErrorCode } from '../../../shared/domain/errors';
import { AccountImportError } from '../application/account-import';
import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { AccountError, type AccountFailure } from '../application/account-port';

const errorResponses: Record<AccountFailure, ErrorData> = {
  missing: ErrorResponseData.USER_NOT_FOUND,
  usernameTaken: ErrorResponseData.USERNAME_EXISTED,
  selfAdminChange: ErrorResponseData.ADMIN_SELF_CHANGE_FORBIDDEN,
  primaryAdminProtected: ErrorResponseData.PRIMARY_ADMIN_PROTECTED,
  lastActiveAdmin: ErrorResponseData.LAST_ACTIVE_ADMIN_REQUIRED,
};

@Catch(AccountError)
export class AccountExceptionFilter implements ExceptionFilter<AccountError> {
  private readonly appFilter = new AppExceptionHandlerFilter();

  catch(error: AccountError, host: ArgumentsHost) {
    this.appFilter.catch(new AppError(errorResponses[error.reason]), host);
  }
}

@Catch(AccountImportError)
export class AccountImportExceptionFilter implements ExceptionFilter<AccountImportError> {
  catch(error: AccountImportError, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(400)
      .json({
        success: false,
        error: {
          errorCode: ErrorCode.DATA_SEND_INVALID,
          errorMessage: 'Dữ liệu nhập không hợp lệ.',
        },
        errors: error.errors,
        timestamp: new Date().toISOString(),
      });
  }
}
