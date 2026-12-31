import React,{useRef,useState} from "react";
import {api} from "./services/api.js";
import {usePolling} from "./hooks/usePolling.js";
import {summarize} from "./services/task-view.js";
import {Signal} from "./components/Status.jsx";
import {TaskForm} from "./components/TaskForm.jsx";
import {TaskList} from "./components/TaskList.jsx";
import {ProjectPanel} from "./components/ProjectPanel.jsx";
import {TaskDetail} from "./components/TaskDetail.jsx";

const EMPTY=[];
export default function App(){
  const health=usePolling(api.health,15000);
  const catalog=usePolling(api.models,15000);
  const jobs=usePolling(api.tasks,2000);
  const [selected,setSelected]=useState(null);
  const [busy,setBusy]=useState(false);
  const [operationError,setOperationError]=useState("");
  const lock=useRef(false);
  const tasks=jobs.data?.tasks||EMPTY,queue=jobs.data?.queue;
  const stats=summarize(tasks);
  const current=tasks.find(t=>t.id===selected)||(!selected?tasks.at(-1):null);
  const models=catalog.data?.models||EMPTY;
  const apiReady=Boolean(jobs.data&&!jobs.error);
  const ready=apiReady&&health.data?.ollama?.ready===true&&!health.error;

  async function act(operation){
    if(lock.current)return;
    lock.current=true;setBusy(true);setOperationError("");
    try {await operation();}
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
  function executeExisting(id){
    void act(()=>api.execute(id)).catch(()=>{});
  }
  function resume(){
    if(!window.confirm("¿Confirmaste que el fallo de infraestructura está resuelto y que no queda una inferencia incierta activa?"))return;
    void act(()=>api.resume()).catch(()=>{});
  }
  return <main className="shell">
    <header className="header"><div className="brand"><div className="logo" aria-hidden="true"><i/><i/><i/><i/></div><div><h1>Learn IA Factory</h1><span>Harness local · v0.7.1</span></div></div>
      <button className="secondary" onClick={()=>{health.refresh();jobs.refresh();catalog.refresh();}}>Actualizar sistema</button>
    </header>
    <div className="heading"><div><h2>Centro de ejecución</h2><p>Envía tareas y verifica el resultado del harness.</p></div><span className={"connection "+(apiReady?"success":"warning")}><span className={"dot "+(apiReady?"success":"warning")}/>{apiReady?"API conectada":"Sin conexión confirmada"}</span></div>
    <div className="signals">
      <Signal label="API Express" value={apiReady?"Conectada":jobs.error?"Desconectada":"Comprobando"} detail="127.0.0.1 · backend local" tone={apiReady?"success":"warning"}/>
      <Signal label="Ollama" value={ready?"Disponible":health.error||health.data?"No confirmado":"Comprobando"} detail={health.data?.ollama?.baseUrl?health.data.ollama.baseUrl+(health.data.ollama.code?" · "+health.data.ollama.code:""):health.data?.ollama?.code||"Estado de la sonda HTTP"} tone={ready?"success":"warning"}/>
      <Signal label="Cola de ejecución" value={queue?(queue.paused?"Pausada":queue.active?"Ocupada":"Libre"):"Sin datos"} detail={queue?queue.queued+" en espera · "+(queue.active?"1 activa":"0 activas"):"No consultada"} tone={queue&&!queue.paused?"success":"warning"}/>
      <Signal label="Modelos" value={catalog.data?String(models.length):"—"} detail={catalog.error?"Inventario no actualizado":catalog.data&&!models.length?"Sin modelos en este proveedor":"Catálogo del proveedor"} tone={catalog.data&&!catalog.error?"success":"warning"}/>
    </div>
    {queue?.paused&&<div className="queue-alert" role="alert"><div><strong>Cola pausada</strong><p>Diagnostica el bloqueo antes de reanudar. No se repetirá la tarea bloqueada.</p></div><button className="secondary" disabled={!ready||busy} onClick={resume}>Reanudar cola</button></div>}
    {operationError&&<div className="notice danger" role="alert">{operationError}</div>}
    <div className="summary" aria-label="Resumen de tareas">{[
      ["Total",stats.total,"neutral"],["En ejecución o cola",stats.active,"running"],["Aprobadas",stats.passed,"success"],["Requieren revisión",stats.review,"warning"]
    ].map(([label,value,tone])=><div key={label}><span>{label}</span><strong className={tone}>{jobs.data?value:"—"}</strong></div>)}</div>
    <div className="main-grid">
      <TaskForm models={models} modelsLoading={catalog.loading} modelsError={catalog.error} refreshModels={catalog.refresh} onSubmit={submit} busy={busy} available={ready}/>
      <div className="right-column">
        <TaskList tasks={tasks} selected={current?.id} onSelect={setSelected} loading={jobs.loading} error={jobs.error} updatedAt={jobs.updatedAt} refresh={jobs.refresh}/>
        <TaskDetail task={current} canExecute={ready} busy={busy} onExecute={executeExisting}/>
      </div>
    </div>
    <ProjectPanel/>
    <footer><span>Entorno local · El estado de tareas dura hasta reiniciar la API.</span><span>Docker se verifica al ejecutar la receta de código.</span></footer>
  </main>;
}
