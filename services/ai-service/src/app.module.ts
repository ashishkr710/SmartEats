import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';

import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import redisConfig from './config/redis.config';
import kafkaConfig from './config/kafka.config';
import openaiConfig from './config/openai.config';
import jwtConfig from './config/jwt.config';

import { LoggerModule } from './shared/logger/logger.module';
import { KafkaModule } from './shared/kafka/kafka.module';
import { AIProviderModule } from './providers/ai-provider.module';

import { NlSearchModule } from './nl-search/nl-search.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { FraudModule } from './fraud/fraud.module';
import { SupportModule } from './support/support.module';
import { HealthModule } from './health/health.module';
import { AppController } from './app.controller';
import { JwtStrategy } from './shared/strategies/jwt.strategy';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig, kafkaConfig, openaiConfig, jwtConfig],
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('mongodb.uri'),
      }),
      inject: [ConfigService],
    }),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
      }),
      inject: [ConfigService],
    }),
    LoggerModule,
    KafkaModule,
    AIProviderModule,
    NlSearchModule,
    RecommendationsModule,
    FraudModule,
    SupportModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [JwtStrategy],
})
export class AppModule {}
