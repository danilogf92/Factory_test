import {useEffect,useRef,useState,type FormEvent} from "react";
import type {User} from "./auth.mjs";
import {AuthError} from "./auth.mjs";
import {adminRequest,visibleSections,type Role,type RolesResult} from "./admin.mjs";

import {CustomersPanel} from "./CustomersPanel";

type Props={user:User;onSessionExpired:()=>void;onRefresh:()=>void};
const errorText=(e:unknown)=>e instanceof Error?e.message:"No se pudo confirmar la operación.";
function allowedTarget(actor:User,roleId:string){
  return roleId!=="super-admin"&&(actor.roleId==="super-admin"||(actor.roleId==="admin"&&roleId!=="admin"));
}
export function AdminPanel({user,onSessionExpired,onRefresh}:Props){
  const sections=visibleSections(user),[selected,setSelected]=useState("dashboard");
  const active=sections.some(s=>s.id===selected)?selected:sections[0]?.id;
  return <div className="admin-panel">
    <div className="row"><div><h2>Hola, {user.name}</h2><span className="role-badge">{user.roleName}</span></div><button className="quiet" onClick={onRefresh}>Actualizar sesión</button></div>
    <nav className="admin-nav" aria-label="Navegación principal">{sections.map(s=><button key={s.id} className={active===s.id?"selected":"quiet"} aria-current={active===s.id?"page":undefined} onClick={()=>setSelected(s.id)}>{s.label}</button>)}</nav>
    {active==="dashboard"&&<Dashboard user={user} onSessionExpired={onSessionExpired}/>}
    {active==="users"&&<Users user={user} onSessionExpired={onSessionExpired}/>}
    {active==="customers"&&<CustomersPanel user={user} onSessionExpired={onSessionExpired}/>}
    {active==="roles"&&<Roles user={user} onSessionExpired={onSessionExpired}/>}
  </div>;
}
function Dashboard({user,onSessionExpired}:{user:User;onSessionExpired:()=>void}){
  const [state,setState]=useState("Comprobando acceso…");
  useEffect(()=>{let active=true;adminRequest<{user:User}>("dashboard").then(()=>{if(active)setState("Acceso autorizado por el servidor.");}).catch(e=>{if(active){setState(errorText(e));if(e instanceof AuthError&&e.status===401)onSessionExpired();}});return()=>{active=false;};},[onSessionExpired]);
  return <div><div className="dashboard-summary"><div><small>Cuenta</small><strong>{user.name}</strong></div><div><small>Rol</small><strong>{user.roleName}</strong></div><div><small>Permisos</small><strong>{user.permissions.length}</strong></div></div><p role="status">{state}</p><p className="muted">{user.email}</p></div>;
}
function Users({user,onSessionExpired}:{user:User;onSessionExpired:()=>void}){
  const write=user.permissions.includes("users:write");
  const [users,setUsers]=useState<User[]>([]),[roles,setRoles]=useState<Role[]>([]);
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [editing,setEditing]=useState<User|null>(null),[showForm,setShowForm]=useState(false);
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[role,setRole]=useState("user"),[active,setActive]=useState(true);
  const [revision,refresh]=useState(0);const lock=useRef(false);
  const choices=roles.filter(r=>allowedTarget(user,r.id));
  function fail(e:unknown){setError(errorText(e));if(e instanceof AuthError&&e.status===401)onSessionExpired();}
  useEffect(()=>{
    let valid=true;setLoading(true);setError("");
    Promise.all([adminRequest<{users:User[]}>("users"),write?adminRequest<RolesResult>("roles"):Promise.resolve({roles:[],customPermissions:[]})])
      .then(([list,roleList])=>{if(valid){setUsers(list.users);setRoles(roleList.roles);}})
      .catch(e=>{if(valid){setUsers([]);setRoles([]);fail(e);}}).finally(()=>{if(valid)setLoading(false);});
    return()=>{valid=false;};
  },[revision,write,onSessionExpired]);
  function edit(account:User|null){
    setEditing(account);setName(account?.name||"");setEmail(account?.email||"");setPassword("");setRole(account?.roleId||"user");setActive(account?.active??true);setShowForm(true);setError("");setNotice("");
  }
  async function save(e:FormEvent){
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
    try{
      if(editing)await adminRequest("users/"+editing.id,"PATCH",{name,roleId:role,active});
      else await adminRequest("users","POST",{name,email,password,roleId:role});
      setShowForm(false);setNotice(editing?"Usuario actualizado. Sus sesiones anteriores quedaron invalidadas.":"Usuario creado.");refresh(v=>v+1);
    }catch(e){fail(e);}finally{setPassword("");setBusy(false);lock.current=false;}
  }
  return <div>
    <div className="row"><h3>Usuarios</h3><div className="row"><button className="quiet" disabled={loading||busy} onClick={()=>refresh(v=>v+1)}>Actualizar</button>{write&&<button disabled={loading||busy||!choices.length} onClick={()=>edit(null)}>Nuevo usuario</button>}</div></div>
    {error&&<p role="alert" className="warn">{error}</p>}{notice&&<p role="status" className="good">{notice}</p>}
    {loading?<p role="status">Consultando usuarios…</p>:<div className="table-scroll"><table><thead><tr><th>Nombre y correo</th><th>Rol</th><th>Estado</th>{write&&<th>Acción</th>}</tr></thead><tbody>{users.map(account=><tr key={account.id}><td><strong>{account.name}</strong><small>{account.email}</small></td><td>{account.roleName}</td><td><span className={account.active?"good":"warn"}>{account.active?"Activo":"Inactivo"}</span></td>{write&&<td>{account.id!==user.id&&allowedTarget(user,account.roleId)?<button className="quiet small-button" onClick={()=>edit(account)} disabled={busy}>Editar</button>:"—"}</td>}</tr>)}</tbody></table>{!users.length&&<p>No hay cuentas registradas.</p>}</div>}
    {showForm&&write&&<form className="auth-form edit-form" onSubmit={save}>
      <h3>{editing?"Editar usuario":"Crear usuario"}</h3>
      <label>Nombre<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label>
      <label>Correo<input required type="email" value={email} maxLength={254} onChange={e=>setEmail(e.target.value)} disabled={busy||Boolean(editing)}/></label>
      {!editing&&<label>Contraseña<input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" disabled={busy}/></label>}
      <label>Rol<select value={role} onChange={e=>setRole(e.target.value)} disabled={busy} required>{choices.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      {editing&&<label className="check-label"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)} disabled={busy}/>Usuario activo</label>}
      <div className="row"><button disabled={busy} type="submit">{busy?"Guardando…":"Guardar"}</button><button className="quiet" type="button" disabled={busy} onClick={()=>{setShowForm(false);setPassword("");}}>Cancelar</button></div>
    </form>}
    <small className="muted">Máximo 200 cuentas en esta vista de laboratorio. El correo no se modifica.</small>
  </div>;
}
function Roles({user,onSessionExpired}:{user:User;onSessionExpired:()=>void}){
  const write=user.permissions.includes("roles:write");
  const [roles,setRoles]=useState<Role[]>([]),[allowed,setAllowed]=useState<string[]>([]);
  const [editing,setEditing]=useState<Role|null>(null),[form,setForm]=useState(false);
  const [id,setId]=useState(""),[name,setName]=useState(""),[permissions,setPermissions]=useState<string[]>(["dashboard:read"]);
  const [error,setError]=useState(""),[notice,setNotice]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);const lock=useRef(false);
  function fail(e:unknown){setError(errorText(e));if(e instanceof AuthError&&e.status===401)onSessionExpired();}
  useEffect(()=>{let valid=true;setLoading(true);setError("");adminRequest<RolesResult>("roles").then(data=>{if(valid){setRoles(data.roles);setAllowed(data.customPermissions);}}).catch(e=>{if(valid){setRoles([]);setAllowed([]);fail(e);}}).finally(()=>{if(valid)setLoading(false);});return()=>{valid=false;};},[revision,onSessionExpired]);
  function open(role:Role|null){setEditing(role);setId(role?.id||"custom-");setName(role?.name||"");setPermissions(role?.permissions||["dashboard:read"]);setForm(true);setError("");setNotice("");}
  async function save(e:FormEvent){
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError("");setNotice("");
    try{
      if(editing)await adminRequest("roles/"+editing.id,"PATCH",{name,permissions});
      else await adminRequest("roles","POST",{id,name,permissions});
      setForm(false);setNotice("Rol guardado. Los permisos se evalúan en cada solicitud.");refresh(v=>v+1);
    }catch(e){fail(e);}finally{setBusy(false);lock.current=false;}
  }
  return <div>
    <div className="row"><h3>Roles y permisos</h3><div className="row"><button className="quiet" disabled={loading||busy} onClick={()=>refresh(v=>v+1)}>Actualizar</button>{write&&<button disabled={loading||busy} onClick={()=>open(null)}>Nuevo rol</button>}</div></div>
    {error&&<p role="alert" className="warn">{error}</p>}{notice&&<p role="status" className="good">{notice}</p>}
    {loading?<p>Consultando roles…</p>:<div className="role-grid">{roles.map(r=><article className="role-card" key={r.id}><div className="row"><strong>{r.name}</strong><small>{r.system?"Sistema":"Personalizado"}</small></div><ul>{r.permissions.map(p=><li key={p}>{p}</li>)}</ul>{write&&!r.system&&<button className="quiet" disabled={busy} onClick={()=>open(r)}>Editar permisos</button>}</article>)}</div>}
    {form&&write&&<form className="auth-form edit-form" onSubmit={save}><h3>{editing?"Editar rol":"Nuevo rol personalizado"}</h3>
      <label>Identificador<input required pattern="custom-[a-z0-9][a-z0-9\-]*" maxLength={39} value={id} onChange={e=>setId(e.target.value)} disabled={busy||Boolean(editing)}/></label>
      <label>Nombre<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></label>
      <fieldset><legend>Permisos asignables</legend>{allowed.map(p=><label className="check-label" key={p}><input type="checkbox" checked={permissions.includes(p)} disabled={busy||p==="dashboard:read"} onChange={e=>setPermissions(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))}/>{p}</label>)}</fieldset>
      <div className="row"><button disabled={busy}>Guardar</button><button className="quiet" type="button" disabled={busy} onClick={()=>setForm(false)}>Cancelar</button></div></form>}
    <p className="muted">Los roles del sistema son inmutables. Los roles personalizados solo conceden permisos de lectura.</p>
  </div>;
}
