import {useEffect,useRef,useState,type FormEvent} from "react";
import {AuthError,type User} from "./auth.mjs";
import {adminRequest} from "./admin.mjs";
type Fields={name:string;taxId:string;email:string;phone:string};
type Customer=Fields & {id:string;active:boolean;version:number};
type CustomerPage={customers:Customer[];page:number;hasNext:boolean};
const blank=():Fields=>({name:"",taxId:"",email:"",phone:""});
export function CustomersPanel({user,onSessionExpired}:{user:User;onSessionExpired:()=>void}){
  const write=user.permissions.includes("customers:write");
  const [page,setPage]=useState(1),[revision,refresh]=useState(0),[result,setResult]=useState<CustomerPage|null>(null);
  const [form,setForm]=useState<Fields|null>(null),[editing,setEditing]=useState<Customer|null>(null);
  const [error,setError]=useState(""),[notice,setNotice]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  const fail=(e:unknown)=>{setError(e instanceof Error?e.message:"No se pudo confirmar la operación.");if(e instanceof AuthError&&e.status===401)onSessionExpired();};
  useEffect(()=>{
    let current=true;setLoading(true);setError("");setResult(null);
    adminRequest<CustomerPage>("customers?page="+page).then(data=>{if(current)setResult(data);}).catch(e=>{if(current)fail(e);}).finally(()=>{if(current)setLoading(false);});
    return()=>{current=false;};
  },[page,revision,onSessionExpired]);
  function open(row:Customer|null){setEditing(row);setForm(row?{name:row.name,taxId:row.taxId,email:row.email,phone:row.phone}:blank());setError("");setNotice("");}
  async function mutate(action:()=>Promise<unknown>,message:string,close=false){
    if(lock.current||!write)return;
    lock.current=true;setBusy(true);setError("");setNotice("");
    try{await action();if(close)setForm(null);setNotice(message);refresh(v=>v+1);}
    catch(e){fail(e);}
    finally{lock.current=false;setBusy(false);}
  }
  function save(e:FormEvent){
    e.preventDefault();if(!form)return;
    void mutate(()=>editing?adminRequest("customers/"+editing.id,"PATCH",{...form,version:editing.version}):adminRequest("customers","POST",form),editing?"Cliente actualizado.":"Cliente creado.",true);
  }
  function toggle(row:Customer){
    if(!window.confirm(row.active?"¿Archivar este cliente? Sus datos se conservarán.":"¿Reactivar este cliente?"))return;
    void mutate(()=>adminRequest("customers/"+row.id,"PATCH",{active:!row.active,version:row.version}),row.active?"Cliente archivado.":"Cliente reactivado.");
  }
  return <div>
    <div className="row"><h3>Clientes</h3><div className="row"><button className="quiet" disabled={busy||loading} onClick={()=>refresh(v=>v+1)}>Actualizar</button>{write&&<button disabled={busy} onClick={()=>open(null)}>Nuevo cliente</button>}</div></div>
    {error&&<p role="alert" className="warn">{error}</p>}{notice&&<p role="status" className="good">{notice}</p>}
    {loading?<p>Consultando clientes…</p>:result&&<><div className="table-scroll"><table><thead><tr><th>Cliente</th><th>Identificación</th><th>Contacto</th><th>Estado</th>{write&&<th>Acciones</th>}</tr></thead><tbody>{result.customers.map(row=><tr key={row.id}><td>{row.name}</td><td>{row.taxId||"—"}</td><td><div>{row.email||"—"}</div><small>{row.phone}</small></td><td>{row.active?"Activo":"Archivado"}</td>{write&&<td><button className="quiet small-button" onClick={()=>open(row)} disabled={busy}>Editar</button><button className="quiet small-button" onClick={()=>toggle(row)} disabled={busy}>{row.active?"Archivar":"Reactivar"}</button></td>}</tr>)}</tbody></table>{!result.customers.length&&<p>No hay clientes en esta página.</p>}</div>
      <div className="row"><button className="quiet" disabled={busy||page===1} onClick={()=>setPage(n=>n-1)}>Anterior</button><span>Página {page}</span><button className="quiet" disabled={busy||!result.hasNext} onClick={()=>setPage(n=>n+1)}>Siguiente</button></div></>}
    {form&&write&&<form className="auth-form edit-form" onSubmit={save}>
      <h3>{editing?"Editar cliente":"Nuevo cliente"}</h3>
      <label>Nombre<input required maxLength={120} value={form.name} disabled={busy} onChange={e=>setForm({...form,name:e.target.value})}/></label>
      <label>Identificación / RUC<input maxLength={32} value={form.taxId} disabled={busy} onChange={e=>setForm({...form,taxId:e.target.value})}/></label>
      <label>Correo<input type="email" maxLength={254} value={form.email} disabled={busy} onChange={e=>setForm({...form,email:e.target.value})}/></label>
      <label>Teléfono<input type="tel" maxLength={40} value={form.phone} disabled={busy} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
      <div className="row"><button disabled={busy}>Guardar</button><button type="button" className="quiet" disabled={busy} onClick={()=>setForm(null)}>Cancelar</button></div>
    </form>}
  </div>;
}
