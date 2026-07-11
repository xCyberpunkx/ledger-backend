import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import * as express from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  });

  // The Clerk webhook needs the raw request body to verify its svix
  // signature (see webhooks/clerk-webhook.controller.ts). Registering
  // express.raw() for just this path, before Nest's own JSON body
  // parser runs, is what makes req.body a Buffer instead of parsed JSON
  // on that one route only — every other route still gets normal JSON.
  app.use('/api/v1/webhooks/clerk', express.raw({ type: 'application/json' }));

  // ValidationPipe + class-validator DTOs = every request is validated
  // at the edge, before it ever reaches a service. Whitelist strips
  // unknown fields instead of erroring, forbidNonWhitelisted rejects them.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Ledger API running on http://localhost:${port}/api/v1`);
}
bootstrap();
