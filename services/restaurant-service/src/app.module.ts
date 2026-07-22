import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { TerminusModule } from '@nestjs/terminus';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { HealthModule } from './health/health.module';
import { SearchModule } from './search/search.module';
import { LoggerModule } from './shared/logger/logger.module';
import { RedisModule } from './shared/redis/redis.module';
import { KafkaModule } from './shared/kafka/kafka.module';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import redisConfig from './config/redis.config';
import kafkaConfig from './config/kafka.config';
import elasticsearchConfig from './config/elasticsearch.config';

@Module({
  imports: [
    // Configuration — global
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, jwtConfig, redisConfig, kafkaConfig, elasticsearchConfig],
      expandVariables: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Database
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.get<string>('database.url') ?? '',
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
        migrationsRun: true,
        synchronize: false,
        logging: config.get<string>('app.nodeEnv') === 'development',
        ssl: config.get<boolean>('database.ssl') ? { rejectUnauthorized: false } : false,
        extra: {
          max: config.get<number>('database.poolMax') ?? 20,
          min: config.get<number>('database.poolMin') ?? 5,
          idleTimeoutMillis: 30000,
        },
      }),
    }),

    // Rate Limiting
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60000, limit: 200 }],
    }),

    // Health
    TerminusModule,

    // Shared global modules
    LoggerModule,
    RedisModule,
    KafkaModule,
    SearchModule,

    // Feature modules
    RestaurantsModule,
    HealthModule,
  ],
})
export class AppModule {}
