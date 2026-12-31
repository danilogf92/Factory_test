import { Injectable } from "@nestjs/common";
import { MongoClient } from "mongodb";
import { createClient } from "redis";

export type Check = "UP" | "DOWN";
export type Readiness = { status: "READY" | "DEGRADED"; mongodb: Check; redis: Check };
async function mongoPing(): Promise<void> {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL requerida");
  const client = new MongoClient(process.env.MONGO_URL, {
    serverSelectionTimeoutMS: 2000, connectTimeoutMS: 2000, socketTimeoutMS: 2000, timeoutMS: 2500
  });
  try { await client.db().command({ ping: 1 }); }
  finally { await client.close(); }
}
async function redisPing(): Promise<void> {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL requerida");
  const client = createClient({
    url: process.env.REDIS_URL,
    socket: { connectTimeout: 2000, reconnectStrategy: false }
  });
  client.on("error", () => {}); // El resultado se expresa mediante DOWN, sin imprimir credenciales.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      (async () => { await client.connect(); await client.ping(); })(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Timeout")), 2500); })
    ]);
  } finally {
    clearTimeout(timer);
    if (client.isOpen) client.destroy();
  }
}
async function check(fn: () => Promise<void>): Promise<Check> {
  try { await fn(); return "UP"; } catch { return "DOWN"; }
}
export async function evaluateReadiness(mongo = mongoPing, redis = redisPing): Promise<Readiness> {
  const [mongodb, redisState] = await Promise.all([check(mongo), check(redis)]);
  return { status: mongodb === "UP" && redisState === "UP" ? "READY" : "DEGRADED", mongodb, redis: redisState };
}
@Injectable()
export class HealthService {
  private inFlight: Promise<Readiness> | undefined;
  ready(): Promise<Readiness> {
    // Las consultas simultáneas comparten una sonda, no abren múltiples conexiones.
    if (!this.inFlight) this.inFlight = evaluateReadiness().finally(() => { this.inFlight = undefined; });
    return this.inFlight;
  }
}
