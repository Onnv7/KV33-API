import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { AppLoggerProvider } from '../../provider/logger.provider';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, any> {
  private readonly logger = new Logger('HTTP INTERCEPTOR');
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<any> | Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    this.logger.log(
      `Incoming request: ${request.method} ${request.originalUrl}`,
    );
    return next.handle().pipe(
      map((responseData) => {
        this.logger.log(`Outgoing response: ${JSON.stringify(responseData)}`);
        return {
          success: true,
          ...responseData,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
