import React,{useEffect,useRef,useState} from "react";
import {api} from "./services/api.js";
import {usePolling} from "./hooks/usePolling.js";
import {summarize} from "./services/task-view.js";
import {SECTIONS,preferredTheme,sectionFromHash} from "./services/navigation.js";
import {Sidebar} from "./components/Sidebar.jsx";
import {Overview} from "./components/Overview.jsx";
import {SystemPanel} from "./components/SystemPanel.jsx";
import {TaskForm} from "./components/TaskForm.jsx";
import {TaskList} from "./components/TaskList.jsx";
import {ProjectPanel} from "./components/ProjectPanel.jsx";
import {TaskDetail} from "./components/TaskDetail.jsx";

const EMPTY=[];
function initialTheme(){try{return preferredTheme(localStorage.getItem("factory-theme"),window.matchMedia("(prefers-color-scheme: dark)").matches);}catch{return "light";}}
export default function App(){
  const [view,setView]=useState(()=>sectionFromHash(typeof window==="undefined"?"":window.location.hash));
  const [theme,setTheme]=useState(initialTheme);
  const health=usePolling(api.health,15000);
  const catalog=usePolling(api.models,15000);
  const jobs=usePolling(api.tasks,2000);
  const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[operationError,setOperationError]=useState("");
  const lock=useRef(false);
  const tasks=jobs.data?.tasks||EMPTY,queue=jobs.data?.queue;
  const stats=summarize(tasks),current=tasks.find(t=>t.id===selected)||(!selected?tasks.at(-1):null);
  const models=catalog.data?.models||EMPTY;
  const apiReady=Boolean(jobs.data&&!jobs.error),ready=apiReady&&health.data?.ollama?.ready===true&&!health.error;
  const section=SECTIONS.find(x=>x.id===view);
  useEffect(()=>{const update=()=>setView(sectionFromHash(window.location.hash));window.addEventListener("hashchange",update);return()=>window.removeEventListener("hashchange",update);},[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem("factory-theme",theme);}catch{}},[theme]);
  useEffect(()=>{window.scrollTo({top:0,left:0,behavior:"auto"});},[view]);
  function navigate(next){setView(next);if(window.location.hash!=="#"+next)window.location.hash=next;}
  function refresh(){health.refresh();jobs.refresh();catalog.refresh();}
  async function act(operation){
    if(lock.current)return;
    lock.current=true;setBusy(true);setOperationError("");
    try{await operation();}
    catch(e){setOperationError(e.message);throw e;}
    finally{lock.current=false;setBusy(false);jobs.refresh();}
  }
  async function submit(input){
    return act(async()=>{
      let job;
      try{job=await api.create(input);}
      catch(e){throw new Error(e.message+" Consulta el historial antes de volver a crear la tarea.");}
      setSelected(job.id);
      try{await api.execute(job.id);}
      catch(e){throw new Error(e.message+" Tarea creada: "+job.id+". Consulta su estado antes de reenviar.");}
    });
  }
  function executeExisting(id){void act(()=>api.execute(id)).catch(()=>{});}
  function resume(){
    if(!window.confirm("¿Confirmaste que el fallo de infraestructura está resuelto y que no queda una inferencia incierta activa?"))return;
    void act(()=>api.resume()).catch(()=>{});
  }
  return <div className="app-layout">
    <Sidebar active={view} theme={theme} onThemeChange={()=>setTheme(t=>t==="light"?"dark":"light")} apiReady={apiReady}/>
    <main className="workspace">
      <header className="topbar"><div className="topbar-path"><span>Learn IA Factory</span><span aria-hidden="true">/</span><strong>{section.label}</strong></div><div className="topbar-actions"><span className="connection"><span className={"dot "+(ready?"success":"warning")}/>{ready?"Ollama conectado":"Ollama no confirmado"}</span><button className="secondary" onClick={refresh}>Actualizar sistema</button></div></header>
      <div className="content">
        <div className="page-heading"><div><h1>{section.label}</h1><p>{section.description}</p></div>{view==="overview"&&<a href="#executions" className="primary inline-action">Nueva tarea <span aria-hidden="true">+</span></a>}</div>
        {queue?.paused&&<div className="queue-alert" role="alert"><div><strong>Cola pausada</strong><p>Diagnostica el bloqueo antes de reanudar. No se repetirá la tarea bloqueada.</p></div><button className="secondary" disabled={!ready||busy} onClick={resume}>Reanudar cola</button></div>}
        {operationError&&<p className="notice danger" role="alert">{operationError}</p>}
        <div className="page-view" hidden={view!=="overview"}><Overview tasks={tasks} stats={stats} hasData={Boolean(jobs.data)} selectTask={id=>{setSelected(id);navigate("executions");}} updatedAt={jobs.updatedAt} apiReady={apiReady} ready={ready} models={catalog.data?models.length:null} catalogStale={Boolean(catalog.error)} queue={queue}/></div>
        <div className="page-view" hidden={view!=="executions"}>
          <div className="main-grid"><TaskForm models={models} modelsLoading={catalog.loading} modelsError={catalog.error} refreshModels={catalog.refresh} onSubmit={submit} busy={busy} available={ready}/><div className="right-column"><TaskList tasks={tasks} selected={current?.id} onSelect={setSelected} loading={jobs.loading} error={jobs.error} updatedAt={jobs.updatedAt} refresh={jobs.refresh}/><TaskDetail task={current} canExecute={ready} busy={busy} onExecute={executeExisting}/></div></div>
        </div>
        <div className="page-view" hidden={view!=="projects"&&view!=="recipes"}><ProjectPanel mode={view==="recipes"?"recipes":"projects"}/></div>
        <div className="page-view" hidden={view!=="system"}><SystemPanel health={health} catalog={catalog} jobs={jobs} apiReady={apiReady} ready={ready} queue={queue} models={models}/></div>
        <footer><span>Entorno local · Historial de tareas en memoria</span><span>Learn IA Factory v0.8.1</span></footer>
      </div>
    </main>
  </div>;
}
