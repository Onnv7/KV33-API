import { Injectable, NestMiddleware } from '@nestjs/common';

import { Request, Response, NextFunction } from 'express';

import { AppLoggerProvider } from '../../provider/logger.provider';

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  constructor(private readonly logger: AppLoggerProvider) {}

  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;

      this.logger.http(
        `${req.method} ${req.originalUrl} ` + `${res.statusCode} ${duration}ms`,
      );
    });

    next();
  }
}
