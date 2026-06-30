import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded } from 'express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  // Disable the default body parser so we can raise the size limit for
  // base64-encoded (already client-compressed) images.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  const bodyLimit = process.env.BODY_LIMIT ?? '12mb';
  app.use(json({ limit: bodyLimit }));
  app.use(urlencoded({ extended: true, limit: bodyLimit }));

  // Allow the static frontend (and external webhook callers) to reach the API.
  app.enableCors();

  // Serve the modern static frontend from /public at the root path.
  app.useStaticAssets(join(__dirname, '..', 'public'));

  const port = Number(process.env.PORT ?? 3000);
  // Bind to 0.0.0.0 so the container is reachable on Railway.
  await app.listen(port, '0.0.0.0');
}
bootstrap();
