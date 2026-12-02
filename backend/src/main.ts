import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

/** Documentation OpenAPI (Swagger UI). */
function setupSwagger(app: Parameters<typeof SwaggerModule.createDocument>[0], path: string): void {
  const config = new DocumentBuilder()
    .setTitle('DeepWebScraper API')
    .setDescription(
      [
        'Plateforme d extraction, de collecte et d analyse de donnees web.',
        '',
        'Authentification : jeton JWT (`Authorization: Bearer <accessToken>`) ou cle API (`X-API-Key`).',
        'Les roles disponibles sont ADMIN, ANALYST et READER.',
        '',
        'Le moteur de scraping respecte robots.txt, les domaines autorises et ne contourne',
        'jamais les CAPTCHA ni les controles d acces.',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Jeton d acces obtenu via POST /auth/login',
      },
      'access-token',
    )
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-API-Key', description: 'Cle API personnelle' },
      'api-key',
    )
    .addTag('Auth', 'Authentification, sessions et 2FA')
    .addTag('Users', 'Utilisateurs, quotas et cles API')
    .addTag('Targets', 'Cibles de scraping')
    .addTag('Extractors', 'Regles d extraction (CSS, XPath, regex)')
    .addTag('Jobs', 'Jobs de scraping et controle d execution')
    .addTag('Results', 'Resultats, recherche plein texte et comparaison')
    .addTag('Proxies', 'Proxys autorises et disponibilite')
    .addTag('Scheduler', 'Planification cron et detection de changements')
    .addTag('Notifications', 'Notifications utilisateur')
    .addTag('Audit', "Journal d'audit")
    .addTag('System', 'Sante et metriques')
    .build();

  const document = SwaggerModule.createDocument(app, config, { deepScanRoutes: true });
  SwaggerModule.setup(path, app, document, {
    swaggerOptions: { persistAuthorization: true, tagsSorter: 'alpha', docExpansion: 'none' },
    customSiteTitle: 'DeepWebScraper API',
  });
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const logger = app.get(Logger);

  app.useLogger(logger);

  const apiPrefix = config.get<string>('apiPrefix') ?? 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cookieParser());

  app.enableCors({
    origin: config.get<string[]>('cors.origins') ?? [],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Requested-With'],
    exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
      stopAtFirstError: false,
    }),
  );

  app.enableShutdownHooks();

  if (config.get<boolean>('swagger.enabled')) {
    setupSwagger(app, config.get<string>('swagger.path') ?? 'docs');
  }

  const processMode = config.get<string>('processMode') ?? 'all';

  if (processMode === 'worker') {
    await app.init();
    logger.log('Worker demarre (aucun port HTTP ouvert)');
    return;
  }

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`API DeepWebScraper : http://0.0.0.0:${port}/${apiPrefix}`);
  if (config.get<boolean>('swagger.enabled')) {
    logger.log(`Documentation Swagger : /${config.get<string>('swagger.path') ?? 'docs'}`);
  }
}

void bootstrap().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error('Echec du demarrage de l application', error);
  process.exit(1);
});
