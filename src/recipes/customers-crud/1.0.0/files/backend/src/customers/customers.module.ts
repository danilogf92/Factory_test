import {Module} from "@nestjs/common";
import {AuthModule} from "../auth/auth.module";
import {PermissionGuard} from "../rbac/permission.guard";
import {CUSTOMER_STORE} from "./contracts";
import {CustomersController} from "./customers.controller";
import {CustomersService} from "./customers.service";
import {MongoCustomersStore} from "./mongo-customers.store";
@Module({imports:[AuthModule],controllers:[CustomersController],providers:[CustomersService,PermissionGuard,{provide:CUSTOMER_STORE,useClass:MongoCustomersStore}]})
export class CustomersModule{}
