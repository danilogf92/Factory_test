export type CustomerFields={name:string;taxId:string;email:string;phone:string};
export type Customer=CustomerFields & {_id:string;active:boolean;version:number;createdAt:Date;updatedAt:Date};
export type CustomerChange=Partial<CustomerFields & {active:boolean}>;
export const CUSTOMER_STORE=Symbol("CUSTOMER_STORE");
export interface CustomerStore {
  list(page:number):Promise<Customer[]>;
  find(id:string):Promise<Customer|null>;
  create(record:Customer):Promise<void>;
  update(id:string,version:number,change:CustomerChange,updatedAt:Date):Promise<Customer|null>;
}
