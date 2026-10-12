import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const corsOrigin = process.env.CORS_ORIGIN?.split(',').map((origin) => origin.trim());
  app.enableCors({
    origin: corsOrigin ?? true,
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
