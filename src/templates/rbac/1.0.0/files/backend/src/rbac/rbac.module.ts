import {Module} from "@nestjs/common";
import {AuthModule} from "../auth/auth.module";
import {AdminController} from "./admin.controller";
import {AdminService} from "./admin.service";
import {PermissionGuard} from "./permission.guard";
@Module({imports:[AuthModule],controllers:[AdminController],providers:[AdminService,PermissionGuard]})
export class RbacModule{}
