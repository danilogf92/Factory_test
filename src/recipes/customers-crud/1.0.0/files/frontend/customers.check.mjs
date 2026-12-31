import test from "node:test";
import assert from "node:assert/strict";
import {visibleSections,adminRequest} from "./src/admin.mjs";
test("Clientes solo visible con permiso de lectura",()=>{
  assert.ok(visibleSections({permissions:["customers:read"]}).some(x=>x.id==="customers"));
  assert.ok(!visibleSections({permissions:["dashboard:read"]}).some(x=>x.id==="customers"));
});
test("Clientes: paginación y escritura usan API local y encabezado CSRF",async()=>{
  let calls=0;
  await adminRequest("customers?page=2","GET",undefined,async(url,options)=>{calls++;assert.equal(url,"/api/admin/customers?page=2");assert.equal(options.method,"GET");return Response.json({customers:[]});});
  await adminRequest("customers/00000000-0000-4000-8000-000000000000","PATCH",{version:1,active:false},async(url,options)=>{calls++;assert.equal(options.headers["X-Auth-Request"],"1");assert.equal(options.method,"PATCH");assert.deepEqual(JSON.parse(options.body),{version:1,active:false});return Response.json({active:false});});
  assert.equal(calls,2);
  for(const bad of ["customers?page=0","customers?page=1&x=1","customers/../auth"])await assert.rejects(adminRequest(bad),/desconocida/);
});
