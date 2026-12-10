import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { useJsonBodies } from './common/http/json-body';
import { TEnv } from './config/env.schema';

export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<TEnv, true>>(ConfigService);

  app.useLogger(app.get(Logger));
  // `req.ip` keys the rate limits. Behind the frontend server it must be the browser's address,
  // which that server sends in X-Forwarded-For; from any other peer the header is ignored.
  const trustedProxies = config.get('TRUST_PROXY', { infer: true });
  app.set('trust proxy', trustedProxies.length > 0 ? trustedProxies : false);
  app.use(helmet());
  app.use(compression());
  useJsonBodies(app);

  const origins = config
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins.length > 0 ? origins : false, credentials: true });

  app.setGlobalPrefix('api', { exclude: [] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();
}

export function setupSwagger(app: INestApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Finny API').setVersion('1.0').addBearerAuth().build(),
  );
  SwaggerModule.setup('docs', app, document);
}
