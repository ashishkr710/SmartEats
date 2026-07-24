import { registerAs } from '@nestjs/config';

export default registerAs('openai', () => ({
  provider: process.env['AI_PROVIDER'] ?? 'mock',
  apiKey: process.env['OPENAI_API_KEY'] ?? '',
  model: process.env['OPENAI_MODEL'] ?? 'gpt-4o',
  embedModel: process.env['OPENAI_EMBED_MODEL'] ?? 'text-embedding-3-small',
  fraudScoreThreshold: parseFloat(process.env['FRAUD_SCORE_THRESHOLD'] ?? '0.7'),
}));
