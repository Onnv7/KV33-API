import { Injectable, NestMiddleware } from '@nestjs/common';

import { Request, Response, NextFunction } from 'express';

import { AppLoggerProvider } from './logger.provider';
import { redactSensitiveUrl } from '../http/sensitive-route';

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: AppLoggerProvider) {}

  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;

      this.logger.http(
        `${req.method} ${redactSensitiveUrl(req.originalUrl)} ` +
          `${res.statusCode} ${duration}ms`,
      );
    });

    next();
  }
}
