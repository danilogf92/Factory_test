export type User={id:string;email:string;name:string;roleId:string;roleName:string;permissions:string[];active:boolean};
export class AuthError extends Error {status:number;constructor(status:number,message:string);}
export function authRequest(action:"register"|"login"|"me"|"logout", body?:Record<string,string>, fetcher?:typeof fetch):Promise<User|null>;
