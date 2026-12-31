import {BadRequestException,ConflictException,Inject,Injectable,NotFoundException} from "@nestjs/common";
import {randomUUID} from "node:crypto";
import {CUSTOMER_STORE,Customer,CustomerChange,CustomerFields,CustomerStore} from "./contracts";
const fields=["name","taxId","email","phone"] as const;
function body(value:unknown,allowed:readonly string[]):Record<string,unknown>{
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))throw new BadRequestException("Datos de cliente inválidos.");
  return value as Record<string,unknown>;
}
function field(key:typeof fields[number],value:unknown):string{
  const max={name:120,taxId:32,email:254,phone:40}[key];
  if(typeof value!=="string"||value.trim().length>max||/[\x00-\x1f\x7f]/.test(value)||key==="name"&&!value.trim())throw new BadRequestException("Campo de cliente inválido.");
  const text=value.trim();
  if(key==="email"&&text&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))throw new BadRequestException("Correo inválido.");
  return text;
}
function idCheck(id:string){if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))throw new BadRequestException("ID inválido.");}
function view({_id,...rest}:Customer){return {id:_id,...rest};}
@Injectable()
export class CustomersService {
  constructor(@Inject(CUSTOMER_STORE)private readonly store:CustomerStore){}
  async list(raw:unknown){
    if(raw===undefined)raw="1";
    if(typeof raw!=="string"||!(/^[1-9][0-9]{0,3}$/).test(raw))throw new BadRequestException("Página inválida.");
    const page=Number(raw),rows=await this.store.list(page);
    return {customers:rows.slice(0,25).map(view),page,hasNext:rows.length>25&&page<9999};
  }
  async get(id:string){idCheck(id);const row=await this.store.find(id);if(!row)throw new NotFoundException("Cliente no encontrado.");return view(row);}
  async create(value:unknown){
    const b=body(value,fields);
    const data={name:field("name",b.name),taxId:field("taxId",b.taxId??""),email:field("email",b.email??""),phone:field("phone",b.phone??"")} satisfies CustomerFields;
    const now=new Date(),record:Customer={...data,_id:randomUUID(),active:true,version:1,createdAt:now,updatedAt:now};
    await this.store.create(record);return view(record);
  }
  async update(id:string,value:unknown){
    idCheck(id);const b=body(value,[...fields,"active","version"]);
    if(typeof b.version!=="number"||!Number.isSafeInteger(b.version)||b.version<1||b.version>=Number.MAX_SAFE_INTEGER)throw new BadRequestException("Versión inválida.");
    const change:CustomerChange={};
    for(const key of fields)if(key in b)change[key]=field(key,b[key]);
    if("active" in b){if(typeof b.active!=="boolean")throw new BadRequestException("Estado inválido.");change.active=b.active;}
    if(!Object.keys(change).length)throw new BadRequestException("Sin cambios.");
    if(!await this.store.find(id))throw new NotFoundException("Cliente no encontrado.");
    const updated=await this.store.update(id,b.version,change,new Date());
    if(!updated)throw new ConflictException("El cliente cambió; actualiza la lista.");
    return view(updated);
  }
}
