import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  Logger,
} from '@nestjs/common';
import { AppError } from '../model/response-api.model';
import { ErrorCode, HttpCodeMessage } from '../constant/response.constant';
import { Request, Response } from 'express';
import { AppLoggerProvider } from '../../provider/logger.provider';

@Catch(AppError)
export class AppExceptionHandlerFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppExceptionHandlerFilter.name);
  catch(exception: AppError, host: ArgumentsHost) {
    this.logger.error('AppError occurred', exception.stack);
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    response.status(HttpCodeMessage[exception.errorData.errorCode]).json({
      success: false,
      error: exception.errorData,
      ...(process.env.NODE_ENV !== 'production' && {
        devError: {
          message: exception.devMessage,
        },
      }),
      timestamp: new Date().toISOString(),
    });
  }
}

@Catch(Error)
export class ExceptionHandlerFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExceptionHandlerFilter.name);
  catch(exception: Error, host: ArgumentsHost) {
    this.logger.error('Error occurred', exception.stack);
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const message = exception.message;

    response.status(500).json({
      success: false,
      error: { errorCode: ErrorCode.SERVER_ERROR, errorMessage: message },
      ...(process.env.NODE_ENV !== 'production' && {
        devError: {
          message:
            exception instanceof BadRequestException
              ? exception.getResponse()
              : exception.message,
        },
      }),
      timestamp: new Date().toISOString(),
    });
  }
}
