import React from "react";
import {Badge} from "./Status.jsx";
import {taskLabel} from "../services/task-view.js";
export function TaskList({tasks,selected,onSelect,loading,error,updatedAt,refresh}) {
  return <section className="panel list-panel"><div className="panel-head"><div><h2>Historial de tareas</h2><p>{updatedAt?`Actualizado a las ${updatedAt.toLocaleTimeString("es")}`:"Sin actualización todavía"}</p></div><button className="secondary small" onClick={refresh} disabled={loading}>Actualizar</button></div>
    {error&&<p className="notice warning" role="status">No se pudo actualizar. {tasks.length?"Último estado conocido.":error}</p>}
    {!tasks.length?<div className="empty"><span aria-hidden="true">≡</span><h3>{loading?"Consultando tareas…":"Sin tareas todavía"}</h3><p>Tu primera ejecución aparecerá aquí.</p></div>:
      <div className="task-list" aria-label="Tareas">{[...tasks].reverse().map(t=><button key={t.id} aria-pressed={selected===t.id} className={"task-item "+(selected===t.id?"selected":"")} onClick={()=>onSelect(t.id)}>
        <div className="task-top"><span className="task-name">{taskLabel(t)}</span><Badge status={t.status}/></div>
        <div className="task-meta"><span>{t.id.slice(0,8)}</span><span>{t.input?.model||"Receta de código"}</span><span>{new Date(t.createdAt).toLocaleTimeString("es")}</span></div>
      </button>)}</div>}
  </section>;
}
