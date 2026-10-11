import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DataSource, type DataSourceOptions } from 'typeorm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'oportunext',
  password: process.env.DB_PASSWORD ?? 'oportunext',
  database: process.env.DB_NAME ?? 'oportunext',
  entities: [join(__dirname, `../**/*.entity.${ext}`)],
  migrations: [join(__dirname, `../migrations/*.${ext}`)],
  synchronize: false,
};

export default new DataSource(dataSourceOptions);
