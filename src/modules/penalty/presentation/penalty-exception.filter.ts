import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { ErrorResponseData } from '../../../shared/http/constants/response.constant';
import { AppExceptionHandlerFilter } from '../../../shared/http/filters/exception.filter';
import { AppError, type ErrorData } from '../../../shared/http/response.model';
import { PenaltyError } from '../application/penalty-port';
import type { PenaltyFailure } from '../domain/penalty-rules';

const errorResponses: Record<PenaltyFailure, ErrorData> = {
  'not-found': ErrorResponseData.INSPECTION_NOT_FOUND,
  forbidden: ErrorResponseData.REPORT_FORBIDDEN,
  locked: ErrorResponseData.REPORT_LOCKED,
  'not-reported': ErrorResponseData.PENALTY_NOT_REPORTED,
  invalid: ErrorResponseData.PENALTY_INVALID,
};

@Catch(PenaltyError)
export class PenaltyExceptionFilter implements ExceptionFilter<PenaltyError> {
  catch(error: PenaltyError, host: ArgumentsHost) {
    new AppExceptionHandlerFilter().catch(
      new AppError(errorResponses[error.reason]),
      host,
    );
  }
}
