const test=require("node:test"),assert=require("node:assert/strict");
require("reflect-metadata");
const {Module}=require("@nestjs/common"),{NestFactory}=require("@nestjs/core");
const {AUTH_STORE}=require("./dist/auth/contracts");
const {AuthService}=require("./dist/auth/auth.service");
const {AuthController}=require("./dist/auth/auth.controller");
const {localAuthRequest}=require("./dist/auth/local-request");
const {AdminService}=require("./dist/rbac/admin.service");
const {AdminController}=require("./dist/rbac/admin.controller");
const {PermissionGuard}=require("./dist/rbac/permission.guard");
class Store{
 users=new Map();sessions=new Map();roles=new Map();
 async createUser(u){if(this.users.has(u.email))return false;this.users.set(u.email,u);return true;}
 async findByEmail(email){return this.users.get(email)||null;}
 async findById(id){return [...this.users.values()].find(u=>u._id===id)||null;}
 async listUsers(){return [...this.users.values()];}
 async updateUser(id,version,change){
  const u=await this.findById(id);if(!u||u.version!==version)return null;
  const updated={...u,...change,version:u.version+1};this.users.set(u.email,updated);return updated;
 }
 async bootstrapSuperAdmin(email){
  if([...this.users.values()].some(u=>u.roleId==="super-admin"))return false;
  const u=await this.findByEmail(email);if(!u||u.roleId!=="user"||!u.active)return false;
  return Boolean(await this.updateUser(u._id,u.version,{roleId:"super-admin"}));
 }
 async saveSession(s){this.sessions.set(s._id,s);}
 async findSession(d){return this.sessions.get(d)||null;}
 async deleteSession(d){this.sessions.delete(d);}
 async findRole(id){return this.roles.get(id)||null;}
 async listRoles(){return [...this.roles.values()];}
 async createRole(r){if(this.roles.has(r._id))return false;this.roles.set(r._id,r);return true;}
 async updateRole(r){if(!this.roles.has(r._id))return false;this.roles.set(r._id,r);return true;}
}
const account=name=>({email:name+"@example.test",name,password:"test-only-password-123!"});
async function fixture(t){
 const store=new Store();
 class TestModule{}
 Module({controllers:[AuthController,AdminController],providers:[AuthService,AdminService,PermissionGuard,{provide:AUTH_STORE,useValue:store}]})(TestModule);
 const app=await NestFactory.create(TestModule,{logger:false});app.use(localAuthRequest);app.setGlobalPrefix("api");
 await app.listen(0,"127.0.0.1");t.after(()=>app.close());
 const base=await app.getUrl();
 async function req(route,{body,cookie,method=body===undefined?"GET":"POST",header=true,origin}={}){
   const headers={};if(cookie)headers.Cookie=cookie;if(header)headers["X-Auth-Request"]="1";if(origin)headers.Origin=origin;if(body!==undefined)headers["Content-Type"]="application/json";
   const res=await fetch(base+"/api/"+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   return {status:res.status,body:res.status===204?null:await res.json(),cookie:res.headers.get("set-cookie")?.split(";")[0]};
 }
 async function register(name){const r=await req("auth/register",{body:account(name)});assert.equal(r.status,201);return r.body;}
 async function login(name){const {email,password}=account(name),r=await req("auth/login",{body:{email,password}});assert.equal(r.status,200);return r.cookie;}
 async function superAdmin(){
  const u=await register("owner");const old=await login("owner");
  assert.equal(await store.bootstrapSuperAdmin(u.email),true);
  assert.equal((await req("auth/me",{cookie:old})).status,401);
  return {user:u,cookie:await login("owner")};
 }
 return {store,req,register,login,superAdmin};
}
test("RBAC real HTTP: usuario registrado sin escalamiento, dashboard 200 y administración 401/403",async t=>{
 const {req,register,login}=await fixture(t);
 assert.equal((await req("admin/users")).status,401);
 assert.equal((await req("auth/register",{body:{...account("evil"),roleId:"super-admin"}})).status,400);
 const u=await register("basic");assert.equal(u.roleId,"user");assert.deepEqual(u.permissions,["dashboard:read"]);
 const cookie=await login("basic");
 assert.equal((await req("admin/dashboard",{cookie})).status,200);
 assert.equal((await req("admin/users",{cookie})).status,403);
 assert.equal((await req("admin/roles",{cookie})).status,403);
 assert.equal((await req("admin/users",{cookie,body:{...account("other"),roleId:"admin"}})).status,403);
});
test("Super Admin crea Admin, Management y User; Admin no eleva roles ni modifica superiores",async t=>{
 const {req,superAdmin,register,login,store}=await fixture(t);
 const {cookie:owner,user}=await superAdmin();
 const a=await req("admin/users",{cookie:owner,body:{...account("admin"),roleId:"admin"}});
 assert.equal(a.status,201);
 const admin=await login("admin");
 const m=await req("admin/users",{cookie:admin,body:{...account("manager"),roleId:"management"}});assert.equal(m.status,201);
 const management=await login("manager");
 assert.equal((await req("admin/users",{cookie:management})).status,200);
 assert.equal((await req("admin/users",{cookie:management,body:{...account("new"),roleId:"user"}})).status,403);
 assert.equal((await req("admin/users",{cookie:admin,body:{...account("elevated"),roleId:"admin"}})).status,403);
 assert.equal((await req("admin/users",{cookie:owner,body:{...account("anotherowner"),roleId:"super-admin"}})).status,403);
 assert.equal((await req("admin/users/"+user.id,{cookie:admin,method:"PATCH",body:{active:false}})).status,403);
 assert.equal((await req("admin/users/"+a.body.id,{cookie:admin,method:"PATCH",body:{name:"Changed"}})).status,403);
 assert.equal((await req("admin/roles",{cookie:admin,body:{id:"custom-x",name:"X",permissions:["dashboard:read"]}})).status,403);
 const ordinary=await register("ordinary");assert.equal(await store.bootstrapSuperAdmin(ordinary.email),false);
 const response=await req("admin/users",{cookie:owner});assert.ok(response.body.users.every(u=>!("passwordHash" in u)&&!("version" in u)));
});
test("Cambio de rol y desactivación invalidan sesiones anteriores; reactivación no las revive",async t=>{
 const {req,superAdmin,register,login}=await fixture(t);
 const {cookie:owner}=await superAdmin(),u=await register("target"),original=await login("target");
 let r=await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{roleId:"management"}});
 assert.equal(r.status,200);assert.equal((await req("auth/me",{cookie:original})).status,401);
 const active=await login("target");assert.equal((await req("admin/users",{cookie:active})).status,200);
 r=await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{active:false}});assert.equal(r.status,200);
 assert.equal((await req("admin/users",{cookie:active})).status,401);
 assert.equal((await req("auth/login",{body:{email:u.email,password:account("target").password}})).status,401);
 assert.equal((await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{active:true}})).status,200);
 assert.equal((await req("auth/me",{cookie:active})).status,401);await login("target");
});
test("Roles personalizados: inmutables los del sistema, solo lectura y revalidación por solicitud",async t=>{
 const {req,superAdmin,login}=await fixture(t);
 const {cookie:owner}=await superAdmin();
 assert.equal((await req("admin/roles/admin",{cookie:owner,method:"PATCH",body:{name:"Altered",permissions:["dashboard:read"]}})).status,403);
 assert.equal((await req("admin/roles",{cookie:owner,body:{id:"custom-invalid",name:"No",permissions:["dashboard:read","users:write"]}})).status,400);
 const r=await req("admin/roles",{cookie:owner,body:{id:"custom-reader",name:"Reader",permissions:["dashboard:read","users:read"]}});assert.equal(r.status,201);
 assert.equal((await req("admin/roles",{cookie:owner,body:{id:"custom-reader",name:"Duplicate",permissions:["dashboard:read"]}})).status,409);
 const result=await req("admin/users",{cookie:owner,body:{...account("reader"),roleId:"custom-reader"}});assert.equal(result.status,201);
 const reader=await login("reader");
 assert.equal((await req("admin/users",{cookie:reader})).status,200);
 assert.equal((await req("admin/users",{cookie:reader,body:{...account("unallowed"),roleId:"user"}})).status,403);
 assert.equal((await req("admin/roles/custom-reader",{cookie:owner,method:"PATCH",body:{name:"Reader",permissions:["dashboard:read"]}})).status,200);
 assert.equal((await req("admin/users",{cookie:reader})).status,403);
});
test("Mutaciones administrativas bloquean origen externo y ausencia de encabezado",async t=>{
 const {req,superAdmin,register}=await fixture(t);const {cookie:owner}=await superAdmin();const u=await register("subject");
 assert.equal((await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{active:false},header:false})).status,403);
 assert.equal((await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{active:false},origin:"https://foreign.invalid"})).status,403);
 assert.equal((await req("admin/users/"+u.id,{cookie:owner,method:"PATCH",body:{permissions:["users:write"]}})).status,400);
});
