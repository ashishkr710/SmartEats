import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Logger } from './shared/logger/logger.service';
import { GlobalExceptionFilter } from './shared/filters/global-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  // Use Pino logger
  const logger = app.get(Logger);
  app.useLogger(logger);

  // Global API prefix and versioning
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new GlobalExceptionFilter(logger));

  // CORS
  app.enableCors({
    origin: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:4000').split(','),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  // Swagger documentation
  if (process.env['NODE_ENV'] !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('SmartEats User Service API')
      .setDescription('User profile management microservice')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('users', 'Customer and admin user operations')
      .addTag('drivers', 'Driver-specific operations')
      .addTag('health', 'Health check endpoints')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = parseInt(process.env['USER_SERVICE_PORT'] ?? '3002', 10);
  await app.listen(port);

  logger.log(
    `🚀 User Service is running on: http://localhost:${port}/api/v1`,
    'Bootstrap',
  );
  logger.log(
    `📚 Swagger docs: http://localhost:${port}/api/docs`,
    'Bootstrap',
  );
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start User Service:', err);
  process.exit(1);
});
