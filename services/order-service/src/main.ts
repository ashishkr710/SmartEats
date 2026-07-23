import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { Logger } from './shared/logger/logger.service';
import { GlobalExceptionFilter } from './shared/filters/global-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    rawBody: true, // Required for Stripe webhook signature verification
  });

  const logger = app.get(Logger);
  app.useLogger(logger);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter(logger));

  app.enableCors({
    origin: (process.env['ALLOWED_ORIGINS'] ?? 'http://localhost:4000').split(','),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('SmartEats Order Service API')
      .setDescription('Order lifecycle, cart management, payment, and saga coordination')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('cart', 'Cart management')
      .addTag('orders', 'Order lifecycle')
      .addTag('restaurant-orders', 'Restaurant order management')
      .addTag('webhooks', 'Stripe webhook')
      .addTag('health', 'Health checks')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = parseInt(process.env['ORDER_SERVICE_PORT'] ?? '3004', 10);
  await app.listen(port);

  logger.log(
    `🚀 Order Service running on: http://localhost:${port}/api/v1`,
    'Bootstrap',
  );
  logger.log(`📚 Swagger docs: http://localhost:${port}/api/docs`, 'Bootstrap');
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start Order Service:', err);
  process.exit(1);
});
