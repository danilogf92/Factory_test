import type {User} from "./auth.mjs";
export type Role={id:string;name:string;permissions:string[];system:boolean};
export type RolesResult={roles:Role[];customPermissions:string[]};
export function visibleSections(user:User):{id:string;label:string}[];
export function adminRequest<T>(endpoint:string,method?:"GET"|"POST"|"PATCH",body?:unknown,fetcher?:typeof fetch):Promise<T>;
