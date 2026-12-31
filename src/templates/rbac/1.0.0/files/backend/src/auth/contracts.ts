import type {Permission,Role} from "../rbac/roles";
export type PublicUser = { id: string; email: string; name: string; roleId:string; roleName:string; permissions:Permission[]; active:boolean };
export type User = { _id: string; email: string; name: string; passwordHash: string; roleId:string; active:boolean; version:number };
export type Session = { _id: string; userId: string; userVersion:number; expiresAt: Date };
export type UserChange=Partial<Pick<User,"name"|"roleId"|"active">>;
export const AUTH_STORE = Symbol("AUTH_STORE");
export interface AuthStore {
  createUser(user: User): Promise<boolean>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  listUsers():Promise<User[]>;
  updateUser(id:string,version:number,change:UserChange):Promise<User|null>;
  bootstrapSuperAdmin(email:string):Promise<boolean>;
  saveSession(session: Session): Promise<void>;
  findSession(digest: string): Promise<Session | null>;
  deleteSession(digest: string): Promise<void>;
  findRole(id:string):Promise<Role|null>;
  listRoles():Promise<Role[]>;
  createRole(role:Role):Promise<boolean>;
  updateRole(role:Role):Promise<boolean>;
}
