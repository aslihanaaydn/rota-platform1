import { config } from 'dotenv';
import { NestFactory } from '@nestjs/core';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { disableAuthenticatedResponseCaching } from './configure-http-caching';
import { configureSwagger } from './configure-swagger';

config({ path: join(__dirname, '..', '.env') });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  disableAuthenticatedResponseCaching(app);
  const apiPrefix = process.env.API_PREFIX ?? 'api';
  const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5174')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  configureSwagger(app, apiPrefix);

  await app.listen(Number(process.env.PORT ?? 3100));
}

void bootstrap();
