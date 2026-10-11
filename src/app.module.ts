import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USERNAME', 'oportunext'),
        password: config.get<string>('DB_PASSWORD', 'oportunext'),
        database: config.get<string>('DB_NAME', 'oportunext'),
        entities: [join(__dirname, `./**/*.entity.${ext}`)],
        migrations: [join(__dirname, `./migrations/*.${ext}`)],
        // Schema changes only ever come from reviewed migrations — never from
        // entity drift at boot. Run `npm run migration:run` as part of deploy.
        synchronize: false,
        migrationsRun: config.get<string>('DB_MIGRATIONS_RUN', 'false') === 'true',
      }),
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
