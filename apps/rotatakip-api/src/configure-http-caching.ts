import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function disableAuthenticatedResponseCaching(
  app: INestApplication,
): void {
  const httpServer = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void;
  };
  httpServer.disable?.('etag');
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
}
