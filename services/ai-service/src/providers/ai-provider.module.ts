import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AI_PROVIDER } from './ai-provider.interface';
import { OpenAIProvider } from './openai.provider';
import { MockAIProvider } from './mock.provider';
import { Logger } from '../shared/logger/logger.service';

@Global()
@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      useFactory: (configService: ConfigService, logger: Logger) => {
        const provider = configService.get<string>('openai.provider') ?? 'mock';
        logger.log(`Using AI Provider: ${provider}`, 'AIProviderModule');

        if (provider === 'openai') {
          return new OpenAIProvider(configService, logger);
        }
        return new MockAIProvider(logger);
      },
      inject: [ConfigService, Logger],
    },
  ],
  exports: [AI_PROVIDER],
})
export class AIProviderModule {}
