import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,NotFoundException} from "@nestjs/common";
import {AUTH_STORE,AuthStore,PublicUser,UserChange} from "../auth/contracts";
import {AuthService} from "../auth/auth.service";
import {customRole,publicRole,safeStoredRole,systemRoles,systemRole,CUSTOM_PERMISSIONS} from "./roles";
function object(value:unknown,allowed:string[]):Record<string,unknown>{
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))throw new BadRequestException("Datos inválidos.");
  return value as Record<string,unknown>;
}
function validId(value:unknown):value is string{return typeof value==="string"&&/^[a-z0-9-]{1,48}$/.test(value);}
@Injectable()
export class AdminService{
  constructor(@Inject(AUTH_STORE)private readonly store:AuthStore,private readonly auth:AuthService){}
  private canManage(actor:PublicUser,roleId:string){
    // Super Admin is created only by the operator CLI; no web operation changes it.
    if(roleId==="super-admin"||actor.roleId!=="super-admin"&&(actor.roleId!=="admin"||roleId==="admin"))
      throw new ForbiddenException("No puedes administrar este rol.");
  }
  private async assignable(actor:PublicUser,roleId:unknown){
    if(!validId(roleId))throw new BadRequestException("Rol inválido.");
    const role=await this.auth.role(roleId);
    if(!role)throw new BadRequestException("Rol desconocido.");
    this.canManage(actor,roleId);
    return roleId;
  }
  async users(){
    const users=await this.store.listUsers();
    return {users:await Promise.all(users.map(user=>this.auth.profile(user))),limit:200};
  }
  async createUser(actor:PublicUser,value:unknown){
    const b=object(value,["name","email","password","roleId"]);
    const roleId=await this.assignable(actor,b.roleId);
    return this.auth.createAccount({name:b.name,email:b.email,password:b.password},roleId);
  }
  async updateUser(actor:PublicUser,id:string,value:unknown){
    if(!validId(id))throw new BadRequestException("ID inválido.");
    if(actor.id===id)throw new ForbiddenException("No puedes modificar tu propia cuenta desde administración.");
    const b=object(value,["name","roleId","active"]);
    if(!Object.keys(b).length)throw new BadRequestException("Sin cambios.");
    const target=await this.store.findById(id);
    if(!target)throw new NotFoundException("Usuario no encontrado.");
    this.canManage(actor,target.roleId);
    const change:UserChange={};
    if("name" in b){
      if(typeof b.name!=="string"||!b.name.trim()||b.name.trim().length>80)throw new BadRequestException("Nombre inválido.");
      change.name=b.name.trim();
    }
    if("roleId" in b)change.roleId=await this.assignable(actor,b.roleId);
    if("active" in b){
      if(typeof b.active!=="boolean")throw new BadRequestException("Estado inválido.");
      change.active=b.active;
    }
    const updated=await this.store.updateUser(id,target.version,change);
    if(!updated)throw new ConflictException("El usuario cambió; actualiza la lista.");
    return this.auth.profile(updated);
  }
  async roles(){
    const custom=(await this.store.listRoles()).map(safeStoredRole).filter(r=>r!==null);
    return {roles:[...systemRoles(),...custom].map(publicRole),customPermissions:[...CUSTOM_PERMISSIONS]};
  }
  async createRole(value:unknown){
    const b=object(value,["id","name","permissions"]),role=customRole(b.id,b.name,b.permissions);
    if(!await this.store.createRole(role))throw new ConflictException("Identificador de rol duplicado.");
    return publicRole(role);
  }
  async updateRole(id:string,value:unknown){
    if(systemRole(id))throw new ForbiddenException("Los roles del sistema son inmutables.");
    const b=object(value,["name","permissions"]),role=customRole(id,b.name,b.permissions);
    if(!await this.store.updateRole(role))throw new NotFoundException("Rol no encontrado.");
    return publicRole(role);
  }
}
