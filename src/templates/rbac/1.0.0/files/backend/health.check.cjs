const test = require("node:test");
const assert = require("node:assert/strict");
require("reflect-metadata");
const {NestFactory} = require("@nestjs/core");
const {AppModule} = require("./dist/app.module");
const {evaluateReadiness} = require("./dist/health/health.service");
test("Ambas dependencias deben responder para READY", async () => {
  assert.deepEqual(await evaluateReadiness(async()=>{},async()=>{}),{status:"READY",mongodb:"UP",redis:"UP"});
  assert.deepEqual(await evaluateReadiness(async()=>{throw Error("down");},async()=>{}),{status:"DEGRADED",mongodb:"DOWN",redis:"UP"});
});
test("HTTP NestJS: salud, readiness degradada sin configuración y 404",async t=>{
  const saved=[process.env.MONGO_URL,process.env.REDIS_URL];
  delete process.env.MONGO_URL;delete process.env.REDIS_URL;
  t.after(()=>{["MONGO_URL","REDIS_URL"].forEach((k,i)=>{if(saved[i]===undefined)delete process.env[k];else process.env[k]=saved[i];});});
  const app=await NestFactory.create(AppModule,{logger:false});
  t.after(()=>app.close());app.setGlobalPrefix("api");await app.listen(0,"127.0.0.1");
  const url=await app.getUrl();
  const live=await fetch(url+"/api/health");assert.equal(live.status,200);assert.deepEqual(await live.json(),{status:"UP"});
  const ready=await fetch(url+"/api/ready");assert.equal(ready.status,503);
  assert.deepEqual(await ready.json(),{status:"DEGRADED",mongodb:"DOWN",redis:"DOWN"});
  assert.equal((await fetch(url+"/api/missing")).status,404);
});
