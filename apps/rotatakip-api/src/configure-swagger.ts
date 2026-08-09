import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(
  app: INestApplication,
  apiPrefix: string,
): void {
  if (process.env.SWAGGER_ENABLED?.trim().toLowerCase() === 'false') {
    return;
  }

  const config = new DocumentBuilder()
    .setTitle('RotaTakip API')
    .setDescription(
      'RotaTakip work-order, personnel, vehicle and site management API.',
    )
    .setVersion('0.1')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
    customSiteTitle: 'RotaTakip API Docs',
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
