import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "../auth/auth.service";
import { sessionToken } from "../auth/auth.controller";
import type {PublicUser} from "../auth/contracts";
import type {Permission} from "./roles";
const KEY="rbac:permission";
export const Requires=(permission:Permission)=>SetMetadata(KEY,permission);
export type ActorRequest={headers:{cookie?:string};actor:PublicUser};
@Injectable()
export class PermissionGuard implements CanActivate{
  constructor(private readonly reflector:Reflector,private readonly auth:AuthService){}
  async canActivate(context:ExecutionContext){
    const request=context.switchToHttp().getRequest<ActorRequest>();
    const actor=await this.auth.me(sessionToken(request.headers.cookie));
    const permission=this.reflector.getAllAndOverride<Permission>(KEY,[context.getHandler(),context.getClass()]);
    if(!permission||!actor.permissions.includes(permission))throw new ForbiddenException("Permiso insuficiente.");
    request.actor=actor;return true;
  }
}
