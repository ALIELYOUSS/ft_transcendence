import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { static as serveStatic, type Response } from 'express';
import { join } from 'path';
import { AppModule } from './app.module';
import { frontendUrl } from './auth/frontend-url';

const staticOptions = {
  setHeaders: (res: Response) => res.setHeader('X-Content-Type-Options', 'nosniff'),
};

function setupSwagger(app: NestExpressApplication) {
  const config = new DocumentBuilder()
    .setTitle('wemeet API')
    .setDescription('API documentation for the wemeet platform')
    .setVersion('0.1')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use('/uploads/posts', serveStatic(join(process.cwd(), 'uploads', 'posts'), staticOptions));
  app.use('/uploads/avatars', serveStatic(join(process.cwd(), 'uploads', 'avatars'), staticOptions));

  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_SWAGGER === 'true') {
    setupSwagger(app);
  }

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  app.enableCors({
    origin: frontendUrl(),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type, Accept, Authorization',
    credentials: true,
  });

  app.use(cookieParser());
  await app.listen(process.env.PORT ?? 3001);
}

void bootstrap();
