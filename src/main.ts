import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import cookieParser = require("cookie-parser");
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const origins = (config.get<string>("FRONTEND_ORIGIN") ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: origins, credentials: true });
  app.use((request: Request, response: Response, next: NextFunction) => {
    const mutatingMethod = ["POST", "PUT", "PATCH", "DELETE"].includes(
      request.method,
    );
    if (
      mutatingMethod &&
      request.originalUrl.startsWith("/api/v1/") &&
      request.get("x-edc-request") !== "1"
    ) {
      return response.status(403).json({
        statusCode: 403,
        message: "Missing request security header.",
      });
    }
    next();
  });
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const port = Number(config.get<string>("PORT") ?? "3000");
  await app.listen(port);
}

void bootstrap();
