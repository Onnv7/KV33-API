import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import {
  redactSensitiveUrl,
  sensitiveResponseMetadata,
} from '../sensitive-route';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, any> {
  private readonly logger = new Logger('HTTP INTERCEPTOR');
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<any> | Promise<Observable<any>> {
    const request = context
      .switchToHttp()
      .getRequest<{ method: string; originalUrl: string }>();
    this.logger.log(
      `Incoming request: ${request.method} ${redactSensitiveUrl(request.originalUrl)}`,
    );
    const sensitive: unknown =
      Reflect.getMetadata(sensitiveResponseMetadata, context.getHandler()) ??
      Reflect.getMetadata(sensitiveResponseMetadata, context.getClass());
    return next.handle().pipe(
      map((responseData) => {
        if (responseData instanceof StreamableFile) return responseData;
        if (!sensitive)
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
