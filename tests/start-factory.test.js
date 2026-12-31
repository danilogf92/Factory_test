const test=require("node:test"),assert=require("node:assert/strict");
const {ports}=require("../src/scripts/start-factory");
test("Supervisor conserva puertos existentes y rechaza valores ambiguos",()=>{
 assert.deepEqual(ports({}),{api:21000,ui:21001});
 assert.deepEqual(ports({HARNESS_PORT:"22000",FRONTEND_PORT:"22001"}),{api:22000,ui:22001});
 for(const env of [{HARNESS_PORT:"x"},{FRONTEND_PORT:"21000"},{HARNESS_PORT:"80"},{FRONTEND_PORT:"65536"}])assert.throws(()=>ports(env));
});
