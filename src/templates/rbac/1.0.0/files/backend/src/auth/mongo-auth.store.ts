import { Injectable, OnModuleDestroy, ServiceUnavailableException } from "@nestjs/common";
import { MongoClient, MongoServerError, Db } from "mongodb";
import { Role } from "../rbac/roles";
import { AuthStore, User, Session, UserChange } from "./contracts";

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
      // A single active Super Admin is provisioned by the local CLI, never by public registration.
      await db.collection<User>("users").createIndex({roleId:1},{unique:true,partialFilterExpression:{roleId:"super-admin"},name:"one_super_admin"});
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
  listUsers(){return this.run(db=>db.collection<User>("users").find().sort({email:1}).limit(200).toArray());}
  updateUser(id:string,version:number,change:UserChange){
    return this.run(db=>db.collection<User>("users").findOneAndUpdate({_id:id,version},{$set:change,$inc:{version:1}},{returnDocument:"after"}));
  }
  bootstrapSuperAdmin(email:string):Promise<boolean>{
    return this.run(async db=>{
      try {
        const result=await db.collection<User>("users").findOneAndUpdate({email,active:true,roleId:"user"},{$set:{roleId:"super-admin"},$inc:{version:1}},{returnDocument:"after"});
        return Boolean(result);
      }catch(error){if(error instanceof MongoServerError&&error.code===11000)return false;throw error;}
    });
  }
  findRole(id:string){return this.run(db=>db.collection<Role>("roles").findOne({_id:id}));}
  listRoles(){return this.run(db=>db.collection<Role>("roles").find().sort({_id:1}).limit(200).toArray());}
  createRole(role:Role):Promise<boolean>{
    return this.run(async db=>{
      try{await db.collection<Role>("roles").insertOne(role);return true;}
      catch(error){if(error instanceof MongoServerError&&error.code===11000)return false;throw error;}
    });
  }
  updateRole(role:Role):Promise<boolean>{
    return this.run(async db=>Boolean((await db.collection<Role>("roles").updateOne({_id:role._id,system:false},{$set:{name:role.name,permissions:role.permissions}})).matchedCount));
  }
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
