import { json, type NextFunction, type Request, type Response } from 'express';

const parser = json({ strict: false, limit: '100kb' });

export function webhookBodyParser(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (
    request.method !== 'POST' ||
    !/^\/api\/notify\/zalo\/webhook\/[^/]+\/?$/i.test(request.path)
  ) {
    next();
    return;
  }
  parser(request, response, (error?: unknown) => {
    if (error) {
      response.sendStatus(200);
      return;
    }
    next();
  });
}
