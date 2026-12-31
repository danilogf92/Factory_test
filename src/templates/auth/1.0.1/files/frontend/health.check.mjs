import test from "node:test";
import assert from "node:assert/strict";
import {readHealth} from "./src/health.mjs";
const response=(status,body)=>async()=>new Response(JSON.stringify(body),{status});
test("Leer READY",async()=>assert.equal((await readHealth(response(200,{status:"READY",mongodb:"UP",redis:"UP"}))).status,"READY"));
test("Leer DEGRADED 503 sin inventar disponibilidad",async()=>assert.equal((await readHealth(response(503,{status:"DEGRADED",mongodb:"DOWN",redis:"UP"}))).mongodb,"DOWN"));
test("Rechazar respuesta incoherente",async()=>assert.rejects(readHealth(response(200,{status:"READY",mongodb:"DOWN",redis:"UP"}))));
