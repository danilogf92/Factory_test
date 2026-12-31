import React, {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {readHealth,type Health} from "./health.mjs";
import "./styles.css";
import {AuthPanel} from "./AuthPanel";

function App(){
  const [result,setResult]=useState<Health|null>(null);
  const [error,setError]=useState(false);
  const [revision,setRevision]=useState(0);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    setLoading(true);
    readHealth(fetch,AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]))
      .then(value=>{if(active){setResult(value);setError(false);}})
      .catch(()=>{if(active){setResult(null);setError(true);}})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;controller.abort();};
  },[revision]);
  return <main><header><span>Plantilla AUTH · 1.0.1</span><h1>Acceso al proyecto</h1><p>Gestiona tu cuenta y comprueba el estado de la aplicación.</p></header>
    <AuthPanel/>
    <section><div className="row"><h2>Estado de servicios</h2><button disabled={loading} onClick={()=>setRevision(v=>v+1)}>{loading?"Consultando…":"Actualizar"}</button></div>
      <p role="status" className={result?.status==="READY"?"good":"warn"}>{loading?"Verificando servicios…":error?"No se pudo confirmar la API":result?.status==="READY"?"Servicios disponibles":"Servicios degradados"}</p>
      <dl><dt>API NestJS</dt><dd>{loading?"—":result?"Disponible":"No confirmada"}</dd><dt>MongoDB</dt><dd>{loading?"—":result?.mongodb??"—"}</dd><dt>Redis</dt><dd>{loading?"—":result?.redis??"—"}</dd></dl>
    </section>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App/>);
