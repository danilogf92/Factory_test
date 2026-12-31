import {Body,Controller,Get,Param,Patch,Post,Req,UseGuards} from "@nestjs/common";
import {AdminService} from "./admin.service";
import {ActorRequest,PermissionGuard,Requires} from "./permission.guard";
@Controller("admin")
@UseGuards(PermissionGuard)
export class AdminController{
  constructor(private readonly admin:AdminService){}
  @Get("dashboard") @Requires("dashboard:read")
  dashboard(@Req() req:ActorRequest){return {user:req.actor};}
  @Get("users") @Requires("users:read")
  users(){return this.admin.users();}
  @Post("users") @Requires("users:write")
  create(@Req() req:ActorRequest,@Body() body:unknown){return this.admin.createUser(req.actor,body);}
  @Patch("users/:id") @Requires("users:write")
  update(@Req() req:ActorRequest,@Param("id") id:string,@Body() body:unknown){return this.admin.updateUser(req.actor,id,body);}
  @Get("roles") @Requires("roles:read")
  roles(){return this.admin.roles();}
  @Post("roles") @Requires("roles:write")
  createRole(@Body() body:unknown){return this.admin.createRole(body);}
  @Patch("roles/:id") @Requires("roles:write")
  updateRole(@Param("id") id:string,@Body() body:unknown){return this.admin.updateRole(id,body);}
}
