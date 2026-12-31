import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import {RbacModule} from "./rbac/rbac.module";
import {CustomersModule} from "./customers/customers.module";
@Module({ imports: [HealthModule, AuthModule, RbacModule, CustomersModule] })
export class AppModule {}
