import { importBodyParser } from './modules/inspection/presentation/import-body-parser';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { JwtGuard } from './shared/http/guards/jwt.guard';
import {
  AppExceptionHandlerFilter,
  ExceptionHandlerFilter,
} from './shared/http/filters/exception.filter';
import { ResponseInterceptor } from './shared/http/interceptors/response.interceptor';
import { RoleGuard } from './shared/http/guards/role.guard';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use('/api/inspection/import', importBodyParser);

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  });

  app.use(cookieParser());

  // setup guards
  app.useGlobalGuards(app.get(JwtGuard), app.get(RoleGuard));

  // setup global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      // forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseInterceptor());

  const filterList = [
    new ExceptionHandlerFilter(),
    new AppExceptionHandlerFilter(),
  ];

  app.useGlobalFilters(...filterList);
  const swaggerConfig = new DocumentBuilder()
    .setTitle('KV33 API')
    .setDescription('API documentation for KV33 project')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Enter JWT token',
        in: 'header',
      },
      'access-token',
    )
    .addCookieAuth(
      'refreshToken',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'refreshToken',
      },
      'refreshToken',
    )
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  // const entityOptions = await loadSwaggerEntityOptions(dataSource);
  // updateSwaggerEntityOptions(document, entityOptions);
  SwaggerModule.setup('api-docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true, // Keep auth token after reload
      withCredentials: true, // Ensures cookies are sent with request
    },
  });

  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`Server is running on http://localhost:${port}/api-docs`);
}
void bootstrap();
