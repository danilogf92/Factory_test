import React,{useState,useRef} from "react";
import {api} from "../services/api.js";
import {RecipePanel} from "./RecipePanel.jsx";
import {usePolling} from "../hooks/usePolling.js";

export function ProjectPanel({mode="projects"}){
  const catalog=usePolling(api.templates,0),inventory=usePolling(api.projects,0);
  const [name,setName]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[created,setCreated]=useState(null);
  const lock=useRef(false);
  const [selection,setSelection]=useState("base@1.0.0");
  const templates=catalog.data?.templates||[];
  const selected=templates.find(t=>t.id+"@"+t.version===selection);
  const projects=inventory.data?.projects||[];
  async function create(e){
    e.preventDefault();
    if(lock.current||!selected||catalog.error||inventory.error)return;
    lock.current=true;setBusy(true);setError("");setCreated(null);
    try {
      const result=await api.createProject({name,template:selected.id,version:selected.version});
      setCreated(result);setName("");
    } catch(err){setError(err.message+" Consulta los proyectos antes de volver a crear.");}
    finally{lock.current=false;setBusy(false);inventory.refresh();}
  }
  return <>
    <section className="panel project-panel" hidden={mode!=="projects"}>
    <div className="panel-head"><div><h2>Proyectos y plantillas</h2><p>Copia una base versionada sin utilizar Ollama.</p></div><button className="secondary small" onClick={()=>{catalog.refresh();inventory.refresh();}}>Actualizar proyectos</button></div>
    <div className="project-grid">
      <form onSubmit={create}>
        <label htmlFor="project-template">Plantilla disponible</label>
        <select id="project-template" value={selection} onChange={e=>setSelection(e.target.value)} disabled={busy||!templates.length}>
          {templates.map(t=><option key={t.id+"@"+t.version} value={t.id+"@"+t.version}>{t.name} · {t.version}</option>)}
        </select>
        {selected?<div className="recipe"><strong>{selected.name} · {selected.version}</strong><p>{selected.stack.join(" · ")}</p><span>{selected.description}</span></div>:<p className="notice warning">{catalog.loading?"Consultando catálogo…":"Catálogo no disponible"}</p>}
        <label htmlFor="project-name">Nombre del proyecto</label>
        <input id="project-name" placeholder="ej. maintenance-base" value={name} onChange={e=>setName(e.target.value)} maxLength={48} pattern="[a-z](?:[a-z0-9\-]{0,46}[a-z0-9])?" required disabled={busy}/>
        <p className="hint muted">Se creará en workspace/projects. No se instalarán paquetes ni iniciarán contenedores.</p>
        <button className="primary full" type="submit" disabled={busy||!selected||Boolean(catalog.error)||!inventory.data||Boolean(inventory.error)}>{busy?"Copiando…":"Crear proyecto "+(selected?.name||"")}</button>
        {error&&<p className="notice danger" role="alert">{error}</p>}
        {created&&<div className="notice success" role="status"><strong>Copia creada · {created.fileCount} archivos</strong><p className="path"><code>{created.path}</code></p><p>Pendiente de instalar, compilar y verificar Docker. Consulta el README del proyecto.</p></div>}
      </form>
      <div>
        <h3 className="project-heading">Proyectos en disco</h3>
        {inventory.error&&<p role="status" className="notice warning">{inventory.error} {projects.length?"Último inventario conocido.":""}</p>}
        {projects.length===0?<div className="empty">{inventory.loading?"Consultando proyectos…":"No hay proyectos registrados."}</div>:<div className="project-list">{projects.map(p=><div className="project-item" key={p.name}><div className="task-top"><strong>{p.name}</strong><span className={"badge "+(p.status==="SCAFFOLDED"?"neutral":"warning")}>{p.status==="SCAFFOLDED"?"Copia registrada":"Sin registro"}</span></div><small>{p.version?p.template.toUpperCase()+" "+p.version:"Revisar directorio"}</small><code>{p.path}</code></div>)}</div>}
      </div>
    </div>
    </section>
    <section className="panel project-panel" hidden={mode!=="recipes"}><RecipePanel projects={projects} inventoryError={inventory.error} refreshProjects={inventory.refresh}/></section>
  </>;
}
