import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { TerminusModule } from '@nestjs/terminus';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { LoggerModule } from './shared/logger/logger.module';
import { RedisModule } from './shared/redis/redis.module';
import { KafkaModule } from './shared/kafka/kafka.module';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import redisConfig from './config/redis.config';
import kafkaConfig from './config/kafka.config';

@Module({
  imports: [
    // Configuration — global so ConfigService is available everywhere
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, jwtConfig, redisConfig, kafkaConfig],
      expandVariables: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Database — TypeORM with PostgreSQL
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.get<string>('database.url') ?? '',
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
        migrationsRun: true,
        synchronize: false, // NEVER true in production
        logging: config.get<string>('app.nodeEnv') === 'development',
        ssl: config.get<boolean>('database.ssl') ? { rejectUnauthorized: false } : false,
        extra: {
          max: config.get<number>('database.poolMax') ?? 20,
          min: config.get<number>('database.poolMin') ?? 5,
          idleTimeoutMillis: config.get<number>('database.idleTimeout') ?? 30000,
        },
      }),
    }),

    // Rate Limiting — 100 requests / minute by default
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: () => ({
        throttlers: [
          {
            name: 'default',
            ttl: 60000,
            limit: 100,
          },
        ],
      }),
    }),

    // Health checks
    TerminusModule,

    // Shared global modules
    LoggerModule,
    RedisModule,
    KafkaModule,

    // Feature modules
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
