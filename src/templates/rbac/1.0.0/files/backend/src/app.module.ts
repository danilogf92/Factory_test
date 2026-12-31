import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import {RbacModule} from "./rbac/rbac.module";
@Module({ imports: [HealthModule, AuthModule, RbacModule] })
export class AppModule {}
