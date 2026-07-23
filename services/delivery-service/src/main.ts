import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { Logger } from './shared/logger/logger.service';
import { GlobalExceptionFilter } from './shared/filters/global-exception.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  
  const logger = app.get(Logger);
  app.useLogger(logger);
  
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new GlobalExceptionFilter(logger));
  
  const configService = app.get(ConfigService);
  const allowedOrigins = configService.get<string[]>('app.allowedOrigins') ?? [];
  app.enableCors({ origin: allowedOrigins, credentials: true });
  
  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle('Delivery Service API')
    .setDescription('SmartEats Real-Time Delivery & Dispatch Microservice')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  
  const port = configService.get<number>('app.port') ?? 3005;
  await app.listen(port);
  
  logger.log(`Delivery Service is running on port ${port}`, 'Bootstrap');
}
bootstrap();
