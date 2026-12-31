import {Body,Controller,Get,Param,Patch,Post,Query,UseGuards} from "@nestjs/common";
import {PermissionGuard,Requires} from "../rbac/permission.guard";
import {CustomersService} from "./customers.service";
@Controller("admin/customers")
@UseGuards(PermissionGuard)
export class CustomersController {
  constructor(private readonly service:CustomersService){}
  @Get() @Requires("customers:read")
  list(@Query("page") page:unknown){return this.service.list(page);}
  @Get(":id") @Requires("customers:read")
  get(@Param("id") id:string){return this.service.get(id);}
  @Post() @Requires("customers:write")
  create(@Body() body:unknown){return this.service.create(body);}
  @Patch(":id") @Requires("customers:write")
  update(@Param("id") id:string,@Body() body:unknown){return this.service.update(id,body);}
}
