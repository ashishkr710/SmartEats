import { registerAs } from '@nestjs/config';

export default registerAs('elasticsearch', () => ({
  url: process.env['ELASTICSEARCH_URL'] ?? 'http://localhost:9200',
  username: process.env['ELASTICSEARCH_USERNAME'] ?? '',
  password: process.env['ELASTICSEARCH_PASSWORD'] ?? '',
  restaurantsIndex: process.env['ELASTICSEARCH_INDEX_RESTAURANTS'] ?? 'smarteats_restaurants',
}));
