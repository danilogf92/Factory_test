import test from "node:test";
import assert from "node:assert/strict";
import {authRequest,AuthError} from "./src/auth.mjs";
const user={id:"user-1",email:"example@example.test",name:"Example",roleId:"user",roleName:"User",permissions:["dashboard:read"],active:true};
test("Login same-origin, un POST y sin almacenar token",async()=>{
 let calls=0;
 const result=await authRequest("login",{email:user.email,password:"example-only-123!"},async(url,options)=>{
   calls++;assert.equal(url,"/api/auth/login");assert.equal(options.method,"POST");assert.equal(options.credentials,"same-origin");
   assert.equal(options.headers["X-Auth-Request"],"1");return Response.json({...user,token:"not-consumed"});
 });
 assert.deepEqual(result,user);assert.equal(calls,1);
});
test("Sesión protegida rechaza 401 y dependencia caída 503",async()=>{
 for(const status of [401,503])await assert.rejects(authRequest("me",undefined,async()=>new Response(null,{status})),e=>e instanceof AuthError&&e.status===status);
});
test("Logout confirmado por HTTP 204",async()=>{
 assert.equal(await authRequest("logout",{},async()=>new Response(null,{status:204})),null);
 await assert.rejects(authRequest("logout",{},async()=>Response.json(user)));
});
test("No reintenta registro incierto ni permite rutas arbitrarias",async()=>{
 let calls=0;
 await assert.rejects(authRequest("register",{},async()=>{calls++;throw Error("offline");}));
 assert.equal(calls,1);
 await assert.rejects(authRequest("../other",{},async()=>{throw Error("unexpected");}),/desconocida/);
});
