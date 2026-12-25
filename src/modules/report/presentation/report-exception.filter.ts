import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { ReportError } from '../application/report-port';
import type { ReportFailure } from '../domain/report-rules';

const errorResponses: Record<ReportFailure, ErrorData> = {
  'not-found': ErrorResponseData.INSPECTION_NOT_FOUND,
  forbidden: ErrorResponseData.REPORT_FORBIDDEN,
  locked: ErrorResponseData.REPORT_LOCKED,
  'not-due': ErrorResponseData.REPORT_NOT_DUE,
  'has-result': ErrorResponseData.REPORT_HAS_RESULT,
  'has-penalty': ErrorResponseData.REPORT_HAS_PENALTY,
  'agency-not-found': ErrorResponseData.DATA_SEND_INVALID,
  'duplicate-agency': ErrorResponseData.AGENCY_DUPLICATED,
  'invalid-date': ErrorResponseData.DATA_SEND_INVALID,
  invalid: ErrorResponseData.DATA_SEND_INVALID,
};

@Catch(ReportError)
export class ReportExceptionFilter implements ExceptionFilter<ReportError> {
  catch(error: ReportError, host: ArgumentsHost) {
    new AppExceptionHandlerFilter().catch(
      new AppError(errorResponses[error.reason]),
      host,
    );
  }
}
