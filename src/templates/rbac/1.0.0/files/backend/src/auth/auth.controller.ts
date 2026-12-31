import { Body, Controller, ForbiddenException, Get, Header, Headers, HttpCode, Post, Res } from "@nestjs/common";
import { AuthService, SESSION_SECONDS } from "./auth.service";
const COOKIE="factory_session_"+(process.env.AUTH_COOKIE_NAMESPACE||"21300");
if(!/^factory_session_[a-z0-9-]{1,48}$/.test(COOKIE))throw Error("AUTH_COOKIE_NAMESPACE inválido");
type ResponseWithHeader={setHeader(name:string,value:string):void};
export function sessionToken(cookie?:string) {
  const matches=(cookie||"").split(";").map(part=>part.trim()).filter(part=>part.startsWith(COOKIE+"="));
  const value=matches.length===1?matches[0].slice(COOKIE.length+1):"";
  return /^[A-Za-z0-9_-]{43}$/.test(value)?value:undefined;
}
function sessionCookie(token:string,maxAge:number) {
  return COOKIE+"="+token+"; Path=/api; HttpOnly; SameSite=Strict; Max-Age="+maxAge+
    (process.env.AUTH_COOKIE_SECURE==="true"?"; Secure":"");
}
// Browser requests need a custom header; no CORS is enabled. This blocks cross-site form POSTs.
function requireAuthRequest(header?:string) {
  if(header!=="1")throw new ForbiddenException("Solicitud no autorizada.");
}
@Controller("auth")
export class AuthController {
  constructor(private readonly auth:AuthService) {}
  @Post("register")
  @Header("Cache-Control","no-store")
  register(@Body() value:unknown,@Headers("x-auth-request") header?:string) {
    requireAuthRequest(header);return this.auth.register(value);
  }
  @Post("login")
  @Header("Cache-Control","no-store")
  @HttpCode(200)
  async login(@Body() value:unknown,@Headers("x-auth-request") header:string|undefined,@Headers("cookie") cookie:string|undefined,@Res({passthrough:true}) res:ResponseWithHeader) {
    requireAuthRequest(header);
    const result=await this.auth.login(value,sessionToken(cookie));
    res.setHeader("Set-Cookie",sessionCookie(result.token,SESSION_SECONDS));
    return result.user;
  }
  @Get("me")
  @Header("Cache-Control","no-store")
  me(@Headers("cookie") cookie?:string) {return this.auth.me(sessionToken(cookie));}
  @Post("logout")
  @Header("Cache-Control","no-store")
  @HttpCode(204)
  async logout(@Headers("x-auth-request") header:string|undefined,@Headers("cookie") cookie:string|undefined,@Res({passthrough:true}) res:ResponseWithHeader) {
    requireAuthRequest(header);
    await this.auth.logout(sessionToken(cookie));
    res.setHeader("Set-Cookie",sessionCookie("",0));
  }
}
