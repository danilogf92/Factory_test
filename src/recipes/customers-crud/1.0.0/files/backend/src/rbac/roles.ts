import { BadRequestException } from "@nestjs/common";
export const PERMISSIONS=["dashboard:read","users:read","users:write","roles:read","roles:write","customers:read","customers:write"] as const;
export type Permission=typeof PERMISSIONS[number];
export const CUSTOM_PERMISSIONS=["dashboard:read","users:read","roles:read","customers:read"] as const;
export type Role={_id:string;name:string;permissions:Permission[];system:boolean};
const SYSTEM:Role[]=[
  {_id:"super-admin",name:"Super Admin",permissions:[...PERMISSIONS],system:true},
  {_id:"admin",name:"Admin",permissions:["dashboard:read","users:read","users:write","roles:read","customers:read","customers:write"],system:true},
  {_id:"management",name:"Management",permissions:["dashboard:read","users:read","customers:read"],system:true},
  {_id:"user",name:"User",permissions:["dashboard:read"],system:true},
];
export const systemRoles=()=>SYSTEM.map(r=>({...r,permissions:[...r.permissions]}));
export const systemRole=(id:string)=>systemRoles().find(r=>r._id===id);
export const publicRole=(r:Role)=>({id:r._id,name:r.name,permissions:[...r.permissions],system:r.system});
export function customRole(id:unknown,name:unknown,permissions:unknown):Role{
  if(typeof id!=="string"||!/^custom-[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(id))throw new BadRequestException("Identificador custom- inválido.");
  if(typeof name!=="string"||!name.trim()||name.trim().length>80)throw new BadRequestException("Nombre de rol inválido.");
  if(!Array.isArray(permissions)||permissions.length>CUSTOM_PERMISSIONS.length||
    permissions.some(p=>typeof p!=="string"||!CUSTOM_PERMISSIONS.includes(p as typeof CUSTOM_PERMISSIONS[number]))||
    new Set(permissions).size!==permissions.length||!permissions.includes("dashboard:read"))throw new BadRequestException("Permisos personalizados inválidos.");
  return {_id:id,name:name.trim(),permissions:permissions as Permission[],system:false};
}
// Treat malformed data as unauthorized, not as an arbitrary permission source.
export function safeStoredRole(role:Role|null):Role|null{
  if(!role||role.system!==false)return null;
  try{return customRole(role._id,role.name,role.permissions);}catch{return null;}
}
