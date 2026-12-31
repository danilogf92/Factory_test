const test=require("node:test");
const assert=require("node:assert/strict");
require("reflect-metadata");
const {Module}=require("@nestjs/common");
const {NestFactory}=require("@nestjs/core");
const {AUTH_STORE}=require("./dist/auth/contracts");
const {AuthService}=require("./dist/auth/auth.service");
const {AuthController}=require("./dist/auth/auth.controller");
const {localAuthRequest}=require("./dist/auth/local-request");
const {hashPassword,verifyPassword}=require("./dist/auth/password");

class MemoryStore {
  users=new Map();sessions=new Map();
  async createUser(user){if(this.users.has(user.email))return false;this.users.set(user.email,user);return true;}
  async findByEmail(email){return this.users.get(email)||null;}
  async findById(id){return [...this.users.values()].find(u=>u._id===id)||null;}
  async saveSession(session){this.sessions.set(session._id,session);}
  async findSession(digest){return this.sessions.get(digest)||null;}
  async deleteSession(digest){this.sessions.delete(digest);}
}
async function fixture(t,store=new MemoryStore()){
  class TestModule {}
  Module({controllers:[AuthController],providers:[AuthService,{provide:AUTH_STORE,useValue:store}]})(TestModule);
  const app=await NestFactory.create(TestModule,{logger:false});app.use(localAuthRequest);app.setGlobalPrefix("api");
  await app.listen(0,"127.0.0.1");t.after(()=>app.close());
  const base=await app.getUrl();
  async function request(action,{body,cookie,header=true,origin,method=body===undefined?"GET":"POST"}={}){
    const headers={};if(origin)headers.Origin=origin;if(cookie)headers.Cookie=cookie;if(header)headers["X-Auth-Request"]="1";
    if(body!==undefined)headers["Content-Type"]="application/json";
    const res=await fetch(base+"/api/auth/"+action,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    const data=res.status===204?null:await res.json();
    return {status:res.status,body:data,cookie:res.headers.get("set-cookie"),cache:res.headers.get("cache-control")};
  }
  return {request,store};
}
const account={email:"  Test@example.test ",name:" Test User ",password:"example-only-123!"};
const credentials={email:"test@example.test",password:account.password};
test("scrypt: salts independientes, contraseña incorrecta y hash no reversible",async()=>{
  const one=await hashPassword(account.password),two=await hashPassword(account.password);
  assert.notEqual(one,two);assert.ok(!one.includes(account.password));
  assert.equal(await verifyPassword(account.password,one),true);
  assert.equal(await verifyPassword("incorrect-123!",one),false);
  assert.equal(await verifyPassword(account.password),false);
});
test("HTTP AUTH: registro, validación, login, cookie privada, perfil, logout y revocación",async t=>{
  const {request,store}=await fixture(t);
  assert.equal((await request("me")).status,401);
  assert.equal((await request("register",{body:{...account,password:"short"}})).status,400);
  assert.equal((await request("register",{body:{...account,role:"admin"}})).status,400);
  assert.equal((await request("register",{body:account,header:false})).status,403);
  assert.equal((await request("register",{body:account,origin:"https://external.invalid"})).status,403);
  assert.equal((await request("REGISTER",{body:account,origin:"https://external.invalid"})).status,403);
  const created=await request("register",{body:account});
  assert.equal(created.status,201);assert.equal(created.body.email,credentials.email);assert.equal(created.body.name,"Test User");
  assert.deepEqual(Object.keys(created.body).sort(),["active","email","id","name","permissions","roleId","roleName"]);
  assert.notEqual(store.users.get(credentials.email).passwordHash,account.password);
  assert.equal((await request("register",{body:account})).status,409);
  assert.equal((await request("login",{body:{...credentials,password:"incorrect-123!"}})).status,401);
  assert.equal((await request("login",{body:{...credentials,email:"unknown@example.test"}})).status,401);
  const login=await request("login",{body:credentials});assert.equal(login.status,200);
  assert.equal(login.cache,"no-store");assert.match(login.cookie,/HttpOnly/);assert.match(login.cookie,/Path=\/api;/);assert.match(login.cookie,/SameSite=Strict/);
  assert.match(login.cookie,/Max-Age=28800/);assert.deepEqual(login.body,created.body);
  const cookie=login.cookie.split(";")[0];const token=cookie.split("=")[1];
  assert.ok(!store.sessions.has(token));assert.match([...store.sessions.keys()][0],/^[0-9a-f]{64}$/);
  assert.deepEqual((await request("me",{cookie})).body,created.body);
  assert.equal((await request("logout",{body:{},cookie,header:false})).status,403);
  const logout=await request("logout",{body:{},cookie});assert.equal(logout.status,204);assert.match(logout.cookie,/Max-Age=0/);
  assert.equal((await request("me",{cookie})).status,401);assert.equal(store.sessions.size,0);
});
test("HTTP AUTH: nueva sesión revoca la anterior y expiración se aplica sin esperar TTL",async t=>{
  const {request,store}=await fixture(t);
  await request("register",{body:account});
  const a=await request("login",{body:credentials}),old=a.cookie.split(";")[0];
  const wrong=await request("login",{body:{...credentials,password:"incorrect-123!"},cookie:old});
  assert.equal(wrong.status,401);assert.equal((await request("me",{cookie:old})).status,200);
  const b=await request("login",{body:credentials,cookie:old}),current=b.cookie.split(";")[0];
  assert.notEqual(old,current);assert.equal((await request("me",{cookie:old})).status,401);
  assert.equal((await request("me",{cookie:current})).status,200);
  [...store.sessions.values()][0].expiresAt=new Date(0);
  assert.equal((await request("me",{cookie:current})).status,401);
});
test("AUTH limita trabajo simultáneo de contraseñas",async t=>{
  let release;
  const store=new MemoryStore();
  const pending=new Promise(resolve=>{release=resolve;});
  store.findByEmail=async()=>{await pending;return null;};
  const service=new AuthService(store);
  const one=service.login(credentials),two=service.login(credentials);
  // Attach handlers before releasing the in-flight operations.
  const failures=Promise.allSettled([one,two]);
  await assert.rejects(service.login(credentials),e=>e.getStatus()===429);
  release();assert.deepEqual((await failures).map(f=>f.reason.getStatus()),[401,401]);
});
test("Mongo adapter real sin configuración devuelve 503 y no inventa usuarios",async t=>{
  const {MongoAuthStore}=require("./dist/auth/mongo-auth.store");
  const saved=process.env.MONGO_URL;delete process.env.MONGO_URL;
  t.after(()=>{if(saved!==undefined)process.env.MONGO_URL=saved;});
  const store=new MongoAuthStore();t.after(()=>store.onModuleDestroy());
  await assert.rejects(store.findByEmail("test@example.test"),e=>e.getStatus()===503);
});
