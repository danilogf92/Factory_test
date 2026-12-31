import { Injectable, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { MongoClient, MongoServerError, Db } from "mongodb";
import { AuthStore, User, Session } from "./contracts";

@Injectable()
export class MongoAuthStore implements AuthStore, OnModuleDestroy {
  private client?: MongoClient;
  private connecting?: Promise<Db>;
  private db(): Promise<Db> {
    if (!this.connecting) {
      this.connecting = this.connect().catch(error => {
        this.connecting = undefined;
        throw error;
      });
    }
    return this.connecting;
  }
  private async connect(): Promise<Db> {
    if (!process.env.MONGO_URL) throw new ServiceUnavailableException("Almacén de autenticación no disponible.");
    const client = new MongoClient(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 2000, connectTimeoutMS: 2000, timeoutMS: 3000
    });
    try {
      await client.connect();
      const db = client.db();
      await db.collection<User>("users").createIndex({email: 1}, {unique: true});
      await db.collection<Session>("sessions").createIndex({expiresAt: 1}, {expireAfterSeconds: 0});
      this.client = client;
      return db;
    } catch {
      await client.close().catch(()=>{});
      throw new ServiceUnavailableException("Almacén de autenticación no disponible.");
    }
  }
  private async run<T>(fn: (db: Db)=>Promise<T>): Promise<T> {
    try { return await fn(await this.db()); }
    catch { throw new ServiceUnavailableException("Almacén de autenticación no disponible."); }
  }
  createUser(user: User): Promise<boolean> {
    return this.run(async db => {
      try { await db.collection<User>("users").insertOne(user); return true; }
      catch (error) {
        if (error instanceof MongoServerError && error.code === 11000) return false;
        throw error;
      }
    });
  }
  findByEmail(email: string) { return this.run(db=>db.collection<User>("users").findOne({email})); }
  findById(id: string) { return this.run(db=>db.collection<User>("users").findOne({_id:id})); }
  async saveSession(session: Session) {
    await this.run(db=>db.collection<Session>("sessions").insertOne(session));
  }
  findSession(digest: string) { return this.run(db=>db.collection<Session>("sessions").findOne({_id:digest})); }
  async deleteSession(digest: string) {
    await this.run(db=>db.collection<Session>("sessions").deleteOne({_id:digest}));
  }
  async onModuleDestroy() {
    await this.connecting?.catch(()=>{});
    await this.client?.close();
  }
}
