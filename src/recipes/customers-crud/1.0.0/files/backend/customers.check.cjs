const test=require("node:test"),assert=require("node:assert/strict");
require("reflect-metadata");
const {Module,UnauthorizedException}=require("@nestjs/common"),{NestFactory}=require("@nestjs/core");
const {AuthService}=require("./dist/auth/auth.service");
const {PermissionGuard}=require("./dist/rbac/permission.guard");
const {systemRole}=require("./dist/rbac/roles");
const {localAuthRequest}=require("./dist/auth/local-request");
const {CUSTOMER_STORE}=require("./dist/customers/contracts");
const {CustomersController}=require("./dist/customers/customers.controller");
const {CustomersService}=require("./dist/customers/customers.service");
const tokens={owner:"A".repeat(43),admin:"B".repeat(43),management:"C".repeat(43),user:"D".repeat(43)};
const roles={owner:"super-admin",admin:"admin",management:"management",user:"user"};
async function fixture(t){
  const records=new Map();
  const store={
    async list(page){return [...records.values()].sort((a,b)=>a.name.localeCompare(b.name)).slice((page-1)*25,page*25+1);},
    async find(id){return records.get(id)||null;},
    async create(r){records.set(r._id,r);},
    async update(id,version,change,updatedAt){const r=records.get(id);if(!r||r.version!==version)return null;const next={...r,...change,updatedAt,version:version+1};records.set(id,next);return next;}
  };
  const auth={async me(token){const actor=Object.keys(tokens).find(k=>tokens[k]===token);if(!actor)throw new UnauthorizedException();return {id:actor,permissions:systemRole(roles[actor]).permissions};}};
  class TestModule{}
  Module({controllers:[CustomersController],providers:[CustomersService,PermissionGuard,{provide:AuthService,useValue:auth},{provide:CUSTOMER_STORE,useValue:store}]})(TestModule);
  const app=await NestFactory.create(TestModule,{logger:false});app.use(localAuthRequest);app.setGlobalPrefix("api");await app.listen(0,"127.0.0.1");t.after(()=>app.close());
  const base=await app.getUrl();
  async function req({actor,method="GET",path="",body,csrf=true,origin}={}){
    const headers={};if(actor)headers.Cookie="factory_session_"+(process.env.AUTH_COOKIE_NAMESPACE||"21300")+"="+tokens[actor];if(body!==undefined){headers["Content-Type"]="application/json";if(csrf)headers["X-Auth-Request"]="1";}if(origin)headers.Origin=origin;
    const res=await fetch(base+"/api/admin/customers"+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,body:await res.json()};
  }
  return {req,records};
}
test("Clientes: RBAC, 401/403, origen y CSRF",async t=>{
  const {req}=await fixture(t);
  assert.equal((await req()).status,401);
  assert.equal((await req({actor:"user"})).status,403);
  assert.equal((await req({actor:"management"})).status,200);
  for(const actor of ["management","user"])assert.equal((await req({actor,method:"POST",body:{name:"X"}})).status,403);
  assert.equal((await req({actor:"admin",method:"POST",body:{name:"X"},csrf:false})).status,403);
  assert.equal((await req({actor:"owner",origin:"https://foreign.invalid"})).status,403);
});
test("Clientes: crear, consultar, editar con versión, archivar y reactivar",async t=>{
  const {req,records}=await fixture(t);
  let r=await req({actor:"admin",method:"POST",body:{name:"  Cliente A  ",taxId:"123",email:"a@example.test",phone:"123"}});
  assert.equal(r.status,201);assert.equal(r.body.name,"Cliente A");assert.equal(r.body.version,1);assert.equal(r.body.active,true);const id=r.body.id;
  assert.equal((await req({actor:"management",path:"/"+id})).body.name,"Cliente A");
  assert.equal((await req({actor:"management",path:"?page=1"})).body.customers.length,1);
  assert.equal((await req({actor:"management",method:"PATCH",path:"/"+id,body:{name:"Otro",version:1}})).status,403);
  r=await req({actor:"owner",method:"PATCH",path:"/"+id,body:{name:"Cliente B",version:1}});assert.equal(r.status,200);assert.equal(r.body.version,2);
  assert.equal((await req({actor:"owner",method:"PATCH",path:"/"+id,body:{version:1,name:"Stale"}})).status,409);
  r=await req({actor:"admin",method:"PATCH",path:"/"+id,body:{version:2,active:false}});assert.equal(r.body.active,false);assert.equal(records.size,1);
  r=await req({actor:"admin",method:"PATCH",path:"/"+id,body:{version:3,active:true}});assert.equal(r.body.active,true);assert.equal(r.body.version,4);
});
test("Clientes: validación y paginación sin acceso a campos arbitrarios",async t=>{
  const {req,records}=await fixture(t);
  for(const body of [{name:""},{name:"X",email:"invalid"},{name:"X",roleId:"super-admin"},{name:"X",active:false},{name:"X",phone:5}])
    assert.equal((await req({actor:"admin",method:"POST",body})).status,400);
  assert.equal(records.size,0);
  assert.equal((await req({actor:"admin",path:"?page=0"})).status,400);
  assert.equal((await req({actor:"admin",path:"?page=1&page=2"})).status,400);
  assert.equal((await req({actor:"admin",path:"/invalid"})).status,400);
  const missing="00000000-0000-4000-8000-000000000000";
  assert.equal((await req({actor:"admin",path:"/"+missing})).status,404);
  for(let i=0;i<26;i++)assert.equal((await req({actor:"admin",method:"POST",body:{name:"Cliente "+String(i).padStart(2,"0")}})).status,201);
  const first=await req({actor:"admin",path:"?page=1"});assert.equal(first.body.customers.length,25);assert.equal(first.body.hasNext,true);
  const second=await req({actor:"admin",path:"?page=2"});assert.equal(second.body.customers.length,1);assert.equal(second.body.hasNext,false);
});
