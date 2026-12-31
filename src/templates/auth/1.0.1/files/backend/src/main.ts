import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import {localAuthRequest} from "./auth/local-request";

async function bootstrap() {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Puerto inválido");
  const app = await NestFactory.create(AppModule);
  app.use(localAuthRequest);
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  await app.listen(port, process.env.HOST || "127.0.0.1");
}
bootstrap().catch(() => { console.error("No se pudo iniciar la API"); process.exitCode = 1; });
