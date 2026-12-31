import React,{useRef,useState} from "react";
import {api} from "../services/api.js";
import {usePolling} from "../hooks/usePolling.js";
export function RecipePanel({projects,inventoryError,refreshProjects}){
  const catalog=usePolling(api.recipes,0);
  const recipes=catalog.data?.recipes||[];
  const [selection,setSelection]=useState("customers-crud@1.0.0"),[project,setProject]=useState("");
  const [plan,setPlan]=useState(null),[receipt,setReceipt]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const lock=useRef(false);
  const recipe=recipes.find(r=>r.id+"@"+r.version===selection);
  const compatible=projects.filter(p=>p.status==="SCAFFOLDED"&&p.template===recipe?.template&&p.version===recipe?.templateVersion);
  const target=compatible.find(p=>p.name===project);
  const counts=plan?{
    create:plan.files.filter(f=>f.action==="CREATE").length,
    replace:plan.files.filter(f=>f.action==="REPLACE").length,
    conflict:plan.files.filter(f=>f.action==="CONFLICT"||f.action==="MODIFIED").length+plan.checks.filter(c=>c.status==="CONFLICT").length
  }:null;
  function reset(){setPlan(null);setReceipt(null);setError("");}
  const input=()=>({project,recipe:recipe.id,version:recipe.version});
  async function preview(){
    if(lock.current||!target||!recipe)return;lock.current=true;setBusy(true);reset();
    try{setPlan(await api.planRecipe(input()));}
    catch(e){setError(e.message);}
    finally{lock.current=false;setBusy(false);}
  }
  async function apply(){
    if(lock.current||!target||!recipe||plan?.status!=="READY")return;
    if(!window.confirm("¿Aplicar esta receta al código del proyecto? Se respaldarán los archivos que cambian. El despliegue y las pruebas del proyecto quedan pendientes."))return;
    lock.current=true;setBusy(true);setError("");
    try{setReceipt(await api.applyRecipe({...input(),planId:plan.planId}));setPlan(null);refreshProjects();}
    catch(e){setPlan(null);setError(e.message+" Genera una nueva vista previa antes de reintentar.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <div className="recipe-section">
    <div className="panel-head"><div><h2>Recetas de desarrollo</h2><p>Agrega funcionalidades a un proyecto registrado, sin inferencia ni regeneración.</p></div><button className="secondary small" disabled={busy} onClick={()=>{reset();catalog.refresh();}}>Actualizar recetas</button></div>
    <div className="project-grid"><div>
      <label htmlFor="recipe-choice">Receta</label>
      <select id="recipe-choice" value={selection} disabled={busy||!recipes.length} onChange={e=>{setSelection(e.target.value);setProject("");reset();}}>{recipes.map(r=><option key={r.id+"@"+r.version} value={r.id+"@"+r.version}>{r.name} · {r.version}</option>)}</select>
      {recipe&&<div className="recipe"><strong>{recipe.name}</strong><p>{recipe.description}</p><span>Requiere {recipe.template.toUpperCase()} {recipe.templateVersion}</span></div>}
      <label htmlFor="recipe-project">Proyecto de destino</label>
      <select id="recipe-project" value={target?project:""} disabled={busy||!compatible.length} onChange={e=>{setProject(e.target.value);reset();}}><option value="">Seleccionar proyecto</option>{compatible.map(p=><option key={p.name}>{p.name}</option>)}</select>
      {!compatible.length&&<p className="hint muted">Crea o registra primero un proyecto compatible.</p>}
      <button className="secondary full" disabled={busy||!target||Boolean(inventoryError)||Boolean(catalog.error)} onClick={preview}>{busy?"Procesando…":"Vista previa del plan"}</button>
      {error&&<p className="notice danger" role="alert">{error}</p>}
      {catalog.error&&<p className="notice warning">{catalog.error}</p>}
    </div><div>
      {receipt?<div className="notice success" role="status"><strong>Receta aplicada al código</strong><p>{receipt.files.length} archivos · respaldo {receipt.transaction}</p><p>Pendiente de verificar y desplegar. Consulta la documentación del proyecto.</p></div>:plan?<div>
        <div className="row"><strong>{plan.status==="READY"?"Plan sin conflictos":plan.status==="CONFLICT"?"Conflictos detectados":plan.status==="APPLIED_MODIFIED"?"Receta aplicada con cambios posteriores":"Receta ya aplicada"}</strong></div>
        {counts&&<div className="plan-summary" aria-label="Resumen del plan"><div><small>Crear</small><strong>{counts.create}</strong></div><div><small>Modificar</small><strong>{counts.replace}</strong></div><div><small>Conflictos / cambios</small><strong className={counts.conflict?"warning":"success"}>{counts.conflict}</strong></div></div>}
        <div className="recipe-files">{plan.files.map(f=><div key={f.path} className="recipe-file"><span className={"badge "+(f.action==="CONFLICT"||f.action==="MODIFIED"?"warning":"neutral")}>{({CREATE:"Crear",REPLACE:"Modificar",CONFLICT:"Conflicto",APPLIED:"Aplicado",MODIFIED:"Modificado"})[f.action]}</span><code>{f.path}</code></div>)}
          {plan.checks.filter(c=>c.status==="CONFLICT").map(c=><div key={c.path} className="recipe-file"><span className="badge warning">Dependencia</span><code>{c.path}</code></div>)}</div>
        <p className="hint muted">Verificación pendiente: {plan.verification.join(" · ")}</p>
        {plan.status==="READY"&&<button className="primary full" disabled={busy} onClick={apply}>Aplicar receta</button>}
      </div>:<div className="empty">Selecciona la receta y el proyecto para revisar los archivos y cambios.</div>}
    </div></div>
  </div>;
}
