import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AuthContextProvider } from '../../provider/auth-context.provider';

@Injectable()
export class AuthContextMiddleware implements NestMiddleware {
  constructor(private readonly authContext: AuthContextProvider) {}

  use(_req: Request, _res: Response, next: NextFunction) {
    this.authContext.runRequest(next);
  }
}
