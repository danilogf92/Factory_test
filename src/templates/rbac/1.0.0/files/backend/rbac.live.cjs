const assert=require("node:assert/strict"),{randomUUID}=require("node:crypto");
const base=new URL(process.env.AUTH_TEST_URL||"http://127.0.0.1:21301");
if(base.protocol!=="http:"||!["localhost","127.0.0.1"].includes(base.hostname)||base.pathname!=="/"||base.username||base.password)throw Error("URL local requerida.");
async function req(path,body,cookie){
 const headers={"X-Auth-Request":"1"};
 if(body!==undefined)headers["Content-Type"]="application/json";if(cookie)headers.Cookie=cookie;
 const r=await fetch(new URL("/api/"+path,base),{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 return {status:r.status,cookie:r.headers.get("set-cookie")?.split(";")[0],data:r.status===204?null:await r.json()};
}
(async()=>{
 assert.equal((await req("ready")).status,200);assert.equal((await req("admin/users")).status,401);
 const email=randomUUID()+"@example.test",password=randomUUID()+"!";
 const r=await req("auth/register",{email,password,name:"RBAC smoke"});assert.equal(r.status,201);assert.equal(r.data.roleId,"user");
 const login=await req("auth/login",{email,password});assert.equal(login.status,200);assert.ok(login.cookie);
 try{
  assert.equal((await req("admin/dashboard",undefined,login.cookie)).status,200);
  assert.equal((await req("admin/users",undefined,login.cookie)).status,403);
  assert.equal((await req("admin/roles",undefined,login.cookie)).status,403);
 }finally{assert.equal((await req("auth/logout",{},login.cookie)).status,204);}
 assert.equal((await req("admin/dashboard",undefined,login.cookie)).status,401);
 console.log("RBAC smoke: readiness, User, dashboard, 403 administración, logout y 401 verificados.");
})().catch(e=>{console.error("RBAC smoke falló:",e.message);process.exitCode=1;});
