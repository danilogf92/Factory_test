import { BadRequestException, ConflictException, HttpException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { AUTH_STORE, AuthStore, PublicUser, User } from "./contracts";
import { systemRole, safeStoredRole } from "../rbac/roles";
import { hashPassword, verifyPassword } from "./password";
export const SESSION_SECONDS=8*60*60;
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
const invalid=()=>new UnauthorizedException("Credenciales o sesión inválidas.");
function credentials(value:unknown, registration:boolean) {
  if (!value || typeof value!=="object" || Array.isArray(value)) throw new BadRequestException("Datos inválidos.");
  const body=value as Record<string,unknown>;
  const allowed=registration?["email","password","name"]:["email","password"];
  if(Object.keys(body).some(key=>!allowed.includes(key))) throw new BadRequestException("Datos inválidos.");
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException("Correo inválido.");
  if(typeof body.password!=="string"||body.password.length<12||Buffer.byteLength(body.password,"utf8")>128) throw new BadRequestException("Contraseña de 12 caracteres como mínimo y hasta 128 bytes.");
  const name=typeof body.name==="string"?body.name.trim():"";
  if(registration&&(!name||name.length>80)) throw new BadRequestException("Nombre requerido (máximo 80 caracteres).");
  return {email,password:body.password,name};
}
@Injectable()
export class AuthService {
  // Local single-process protection: cap expensive password work and attempts.
  private window={start:0,count:0};
  private active=0;
  constructor(@Inject(AUTH_STORE) private readonly store:AuthStore) {}
  private async limited<T>(operation:()=>Promise<T>):Promise<T> {
    const now=Date.now();
    if(now-this.window.start>=60000)this.window={start:now,count:0};
    if(this.active>=2||this.window.count>=20)throw new HttpException("Demasiadas solicitudes. Intenta más tarde.",429);
    this.window.count++;this.active++;
    try{return await operation();}finally{this.active--;}
  }
  async role(id:string){
    return systemRole(id)||safeStoredRole(await this.store.findRole(id));
  }
  async profile(user:User):Promise<PublicUser> {
    const role=await this.role(user.roleId);
    if(!role)throw invalid();
    return {id:user._id,email:user.email,name:user.name,roleId:role._id,roleName:role.name,permissions:[...role.permissions],active:user.active};
  }
  register(value:unknown):Promise<PublicUser>{return this.createAccount(value,"user");}
  async createAccount(value:unknown,roleId:string):Promise<PublicUser> {
    const {email,password,name}=credentials(value,true);
    return this.limited(async()=>{
      const user:User={_id:randomUUID(),email,name,passwordHash:await hashPassword(password),roleId,active:true,version:1};
      if(!await this.store.createUser(user))throw new ConflictException("No se pudo registrar el correo.");
      return this.profile(user);
    });
  }
  async login(value:unknown,previous?:string):Promise<{user:PublicUser;token:string}> {
    const {email,password}=credentials(value,false);
    return this.limited(async()=>{
      const user=await this.store.findByEmail(email);
      const valid=await verifyPassword(password,user?.passwordHash);
      if(!user||!valid||user.active!==true)throw invalid();
      const profile=await this.profile(user);
      if(previous)await this.store.deleteSession(digest(previous));
      const token=randomBytes(32).toString("base64url");
      await this.store.saveSession({_id:digest(token),userId:user._id,userVersion:user.version,expiresAt:new Date(Date.now()+SESSION_SECONDS*1000)});
      return {user:profile,token};
    });
  }
  async me(token?:string):Promise<PublicUser> {
    if(!token)throw invalid();
    const session=await this.store.findSession(digest(token));
    if(!session||session.expiresAt.getTime()<=Date.now())throw invalid();
    const user=await this.store.findById(session.userId);
    if(!user||user.active!==true||session.userVersion!==user.version)throw invalid();
    return this.profile(user);
  }
  async logout(token?:string):Promise<void> {
    if(token)await this.store.deleteSession(digest(token));
  }
}
