// Run against a local Docker AUTH instance (test environment recommended).
// Creates one uniquely named test user and revokes its session; the user remains in the test database.
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const base=process.env.AUTH_TEST_URL||"http://127.0.0.1:21301";
const url=new URL(base);
if(url.protocol!=="http:"||!["localhost","127.0.0.1"].includes(url.hostname)||url.pathname!=="/"||url.username||url.password)throw Error("AUTH_TEST_URL debe ser loopback HTTP.");
async function call(action,body,cookie){
 const headers={"X-Auth-Request":"1"};
 if(body!==undefined)headers["Content-Type"]="application/json";
 if(cookie)headers.Cookie=cookie;
 const res=await fetch(new URL("/api/auth/"+action,url),{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 return {status:res.status,cookie:res.headers.get("set-cookie")?.split(";")[0],data:res.status===204?null:await res.json()};
}
(async()=>{
 const ready=await fetch(new URL("/api/ready",url),{signal:AbortSignal.timeout(10000)});assert.equal(ready.status,200);
 const email=randomUUID()+"@example.test",password=randomUUID()+"!";
 assert.equal((await call("me")).status,401);
 const registration=await call("register",{email,password,name:"Smoke test"});assert.equal(registration.status,201);
 const login=await call("login",{email,password});assert.equal(login.status,200);assert.ok(login.cookie);
 try{
   const me=await call("me",undefined,login.cookie);assert.equal(me.status,200);assert.equal(me.data.email,email);
 }finally{assert.equal((await call("logout",{},login.cookie)).status,204);}
 assert.equal((await call("me",undefined,login.cookie)).status,401);
 console.log("AUTH smoke: readiness, registro, login, perfil, logout y revocación verificados.");
})().catch(e=>{console.error("AUTH smoke falló:",e.message);process.exitCode=1;});
