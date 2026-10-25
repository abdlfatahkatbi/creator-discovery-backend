import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { getAllowedOrigins, validateEnv } from './config/validate-env';

async function bootstrap() {
  validateEnv();

  const app = await NestFactory.create(AppModule);
  const isProduction = process.env.NODE_ENV === 'production';

  app.enableShutdownHooks();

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
// FIX 2: التقاط أي خطأ أثناء الإقلاع وطباعته بوضوح ثم إيقاف العملية بكود فشل
bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});
