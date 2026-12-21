import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { getAllowedOrigins, validateEnv } from './config/validate-env';

// Flattens class-validator's nested ValidationError tree into a simple
// field -> message list, e.g. [{ field: 'password', message: 'Password
// must be at least 12 characters long' }]. Recurses into `children` so a
// nested DTO (like socialAccounts[0].platform) still reports correctly.
function formatValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): { field: string; message: string }[] {
  const result: { field: string; message: string }[] = [];

  for (const error of errors) {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    if (error.constraints) {
      for (const message of Object.values(error.constraints)) {
        result.push({ field: path, message });
      }
    }

    if (error.children && error.children.length > 0) {
      result.push(...formatValidationErrors(error.children, path));
    }
  }

  return result;
}

async function bootstrap() {
  validateEnv();

  const app = await NestFactory.create(AppModule);
  const isProduction = process.env.NODE_ENV === 'production';

  // Security headers. The default Content-Security-Policy upgrades http to https,
  // which breaks Swagger UI on localhost, so it is turned off outside production.
  app.use(
    helmet({
      ...(isProduction ? {} : { contentSecurityPolicy: false }),
    }),
  );

  // Only browsers on these origins may call the API (tokens travel in the
  // Authorization header, not cookies, so credentials are not enabled).
  app.enableCors({ origin: getAllowedOrigins() });

  app.setGlobalPrefix('v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // FIX: by default, a failed validation throws NestJS's generic
      // { statusCode, message: string[], error } shape, which carries no
      // `code` — our HttpExceptionFilter then has nothing to key off and
      // falls back to UNKNOWN_ERROR, silently dropping the real per-field
      // messages. This exceptionFactory throws our own documented shape
      // instead, matching the API standard: VALIDATION_ERROR + an `errors`
      // array naming exactly which field failed and why.
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          errors: formatValidationErrors(errors),
        }),
    }),
  );
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  // API docs are exposed only outside production.
  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('Creator Discovery Backend API')
      .setDescription(
        'API documentation for the creator discovery and managed advertising platform',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, documentFactory);
  }

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
