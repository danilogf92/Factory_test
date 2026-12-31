import { Module } from "@nestjs/common";
import { AUTH_STORE } from "./contracts";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { MongoAuthStore } from "./mongo-auth.store";
@Module({
  controllers:[AuthController],
  providers:[AuthService,{provide:AUTH_STORE,useClass:MongoAuthStore}],
  exports:[AuthService,AUTH_STORE]
})
export class AuthModule {}
