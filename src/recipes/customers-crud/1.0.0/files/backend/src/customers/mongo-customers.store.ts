import {Injectable,OnModuleDestroy,ServiceUnavailableException} from "@nestjs/common";
import {Collection,MongoClient} from "mongodb";
import type {Customer,CustomerChange,CustomerStore} from "./contracts";
@Injectable()
export class MongoCustomersStore implements CustomerStore,OnModuleDestroy {
  private client?:MongoClient;
  private connecting?:Promise<Collection<Customer>>;
  private collection(){
    if(!this.connecting)this.connecting=this.connect().catch(e=>{this.connecting=undefined;throw e;});
    return this.connecting;
  }
  private async connect(){
    if(!process.env.MONGO_URL)throw new Error("Mongo no configurado");
    const client=new MongoClient(process.env.MONGO_URL,{serverSelectionTimeoutMS:2000,connectTimeoutMS:2000,timeoutMS:3000});
    try{
      await client.connect();
      const collection=client.db().collection<Customer>("customers");
      await collection.createIndex({name:1,_id:1});
      this.client=client;return collection;
    }catch(e){await client.close().catch(()=>{});throw e;}
  }
  private async run<T>(action:(c:Collection<Customer>)=>Promise<T>):Promise<T>{
    try{return await action(await this.collection());}
    catch{throw new ServiceUnavailableException("Almacén de clientes no disponible.");}
  }
  list(page:number){return this.run(c=>c.find().sort({name:1,_id:1}).skip((page-1)*25).limit(26).toArray());}
  find(id:string){return this.run(c=>c.findOne({_id:id}));}
  async create(record:Customer){await this.run(c=>c.insertOne(record));}
  update(id:string,version:number,change:CustomerChange,updatedAt:Date){
    return this.run(c=>c.findOneAndUpdate({_id:id,version},{$set:{...change,updatedAt},$inc:{version:1}},{returnDocument:"after"}));
  }
  async onModuleDestroy(){await this.connecting?.catch(()=>{});await this.client?.close();}
}
