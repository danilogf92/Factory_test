import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import {authRequest,AuthError,type User} from "./auth.mjs";
import {AdminPanel} from "./AdminPanel";
type Mode="login"|"register";
export function AuthPanel(){
  const [user,setUser]=useState<User|null>(null);
  const [mode,setMode]=useState<Mode>("login");
  const [email,setEmail]=useState(""),[name,setName]=useState(""),[password,setPassword]=useState("");
  const [checking,setChecking]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[notice,setNotice]=useState("");
  const [sessionUnknown,setSessionUnknown]=useState(false);
  const lock=useRef(false);
  async function checkSession(){
    setChecking(true);setError("");setSessionUnknown(false);
    try{setUser(await authRequest("me"));}
    catch(e){
      setUser(null);
      if(!(e instanceof AuthError&&e.status===401)){
        setSessionUnknown(true);setError("No se pudo comprobar la sesión. Verifica la API y MongoDB.");
      }
    }finally{setChecking(false);}
  }
  useEffect(()=>{void checkSession();},[]);
  const sessionExpired=useCallback(()=>{setUser(null);setError("Tu sesión terminó. Inicia sesión nuevamente.");},[]);
  function switchMode(next:Mode){setMode(next);setError("");setNotice("");setPassword("");}
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current)return;
    lock.current=true;setBusy(true);setError("");setNotice("");
    try{
      const account=await authRequest(mode,mode==="register"?{name,email,password}:{email,password});
      if(mode==="register"){setMode("login");setNotice("Cuenta creada. Inicia sesión con tu correo.");}
      else{setUser(account);setSessionUnknown(false);}
    }catch(e){setError(e instanceof AuthError?e.message:"No se pudo confirmar la operación. Comprueba la sesión antes de reintentar.");}
    finally{setPassword("");lock.current=false;setBusy(false);}
  }
  async function logout(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try{await authRequest("logout");setUser(null);setNotice("Sesión cerrada.");}
    catch(e){setError(e instanceof AuthError?e.message:"No se pudo confirmar el cierre de sesión.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <section className="auth-section" aria-label="Autenticación">
    {checking?<p role="status">Comprobando sesión…</p>:sessionUnknown?<><h2>Sesión no confirmada</h2><button onClick={()=>void checkSession()}>Comprobar de nuevo</button></>:user?<><div className="row"><span className="good">Sesión autenticada</span><button onClick={()=>void logout()} disabled={busy}>Cerrar sesión</button></div><AdminPanel user={user} onSessionExpired={sessionExpired} onRefresh={()=>void checkSession()}/></>:<>
      <div className="row"><h2>{mode==="login"?"Iniciar sesión":"Crear una cuenta"}</h2><button className="quiet" disabled={busy} onClick={()=>switchMode(mode==="login"?"register":"login")}>{mode==="login"?"Registrarme":"Volver al inicio"}</button></div>
      <form onSubmit={submit} className="auth-form">
        {mode==="register"&&<label>Nombre<input required value={name} maxLength={80} onChange={e=>setName(e.target.value)} autoComplete="name" disabled={busy}/></label>}
        <label>Correo electrónico<input type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" disabled={busy}/></label>
        <label>Contraseña<input type="password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==="register"?"new-password":"current-password"} disabled={busy}/></label>
        {mode==="register"&&<small>Mínimo 12 caracteres. No hay usuarios ni contraseñas predeterminados.</small>}
        <button type="submit" disabled={busy}>{busy?"Procesando…":mode==="login"?"Entrar":"Crear cuenta"}</button>
      </form>
    </>}
    {notice&&<p role="status" className="good">{notice}</p>}
    {error&&<p role="alert" className="warn">{error}</p>}
  </section>;
}
