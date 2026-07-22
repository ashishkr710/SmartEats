import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

export const AppDataSource = new DataSource({
  type: 'postgres',
  url:
    process.env['RESTAURANT_DB_URL'] ??
    'postgresql://postgres:password@localhost:5432/smarteats_restaurants',
  entities: [path.join(__dirname, '../**/*.entity{.ts,.js}')],
  migrations: [path.join(__dirname, './migrations/*{.ts,.js}')],
  synchronize: false,
  logging: true,
});
