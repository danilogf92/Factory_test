import test from "node:test";
import assert from "node:assert/strict";
import {visibleSections,adminRequest} from "./src/admin.mjs";
test("Navegación por permiso: User, Management, Admin y Super Admin",()=>{
 assert.deepEqual(visibleSections({permissions:["dashboard:read"]}).map(s=>s.id),["dashboard"]);
 assert.deepEqual(visibleSections({permissions:["dashboard:read","users:read"]}).map(s=>s.id),["dashboard","users"]);
 assert.deepEqual(visibleSections({permissions:["dashboard:read","users:read","users:write","roles:read","roles:write"]}).map(s=>s.id),["dashboard","users","roles"]);
});
test("PATCH incluye cookie mismo origen y encabezado CSRF; sin reintento",async()=>{
 let calls=0;await adminRequest("users/abc","PATCH",{active:false},async(path,options)=>{
  calls++;assert.equal(path,"/api/admin/users/abc");assert.equal(options.method,"PATCH");assert.equal(options.credentials,"same-origin");assert.equal(options.headers["X-Auth-Request"],"1");
  return Response.json({active:false});
 });assert.equal(calls,1);
});
test("403 real no se confunde con éxito; rutas arbitrarias rechazadas",async()=>{
 await assert.rejects(adminRequest("users","GET",undefined,async()=>new Response(null,{status:403})),e=>e.status===403);
 await assert.rejects(adminRequest("../auth"),/desconocida/);
});
