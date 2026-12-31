import React from "react";
import {Badge} from "./Status.jsx";
import {taskLabel} from "../services/task-view.js";
export function Overview({tasks,stats,hasData,selectTask,updatedAt,apiReady,ready,models,catalogStale,queue}){
  const metrics=[
    {label:"Tareas totales",value:stats.total,tone:"neutral",symbol:"▤"},
    {label:"En curso / en cola",value:stats.active,tone:"running",symbol:"▶"},
    {label:"Aprobadas",value:stats.passed,tone:"success",symbol:"✓"},
    {label:"Requieren revisión",value:stats.review,tone:"warning",symbol:"!"},
  ];
  return <>
    <div className="metric-grid" aria-label="Resumen de tareas">{metrics.map(m=><article className="metric-card" key={m.label}><div className="metric-label"><span>{m.label}</span><span aria-hidden="true" className={"metric-icon "+m.tone}>{m.symbol}</span></div><strong>{hasData?m.value:"—"}</strong></article>)}</div>
    <div className="overview-grid">
      <section className="panel"><div className="panel-head"><div><h2>Actividad reciente</h2><p>{updatedAt?"Actualizado a las "+updatedAt.toLocaleTimeString("es"):"Sin actualización todavía"}</p></div><a href="#executions" className="text-link">Ver ejecuciones →</a></div>
        {!tasks.length?<div className="empty"><h3>Sin tareas registradas</h3><p>Inicia una ejecución para consultar su resultado aquí.</p><a className="primary inline-action" href="#executions">Nueva tarea</a></div>:<div className="table-wrap recent-table"><table><thead><tr><th>Tarea</th><th>Resultado</th><th>Hora</th></tr></thead><tbody>{tasks.slice(-5).reverse().map(t=><tr key={t.id}><td><button type="button" className="task-link" onClick={()=>selectTask(t.id)}>{taskLabel(t)}</button><small>{t.id.slice(0,8)}</small></td><td><Badge status={t.status}/></td><td>{new Date(t.createdAt).toLocaleTimeString("es",{hour:"2-digit",minute:"2-digit"})}</td></tr>)}</tbody></table></div>}
      </section>
      <section className="panel environment-panel"><div className="panel-head"><h2>Entorno local</h2><a className="text-link" href="#system">Ver sistema →</a></div>
        <div className="environment-row"><span className={"dot "+(apiReady?"success":"warning")}/><div><strong>API Express</strong><small>{apiReady?"Conectada":"Sin conexión confirmada"}</small></div></div>
        <div className="environment-row"><span className={"dot "+(ready?"success":"warning")}/><div><strong>Ollama</strong><small>{ready?"Disponible":"Sin conexión confirmada"}</small></div></div>
        <div className="environment-row"><span className={"dot "+(queue&&!queue.paused?"success":"warning")}/><div><strong>Cola</strong><small>{queue?queue.paused?"Pausada":queue.active?"Ocupada":"Libre":"Sin datos"}</small></div></div>
        <div className="environment-row"><span className="dot"/><div><strong>Modelos detectados</strong><small>{models===null?"Sin catálogo":models+(catalogStale?" · último catálogo":" disponibles")}</small></div></div>
      </section>
    </div>
    <section className="panel workflow-panel"><div className="panel-head"><h2>Desarrollo incremental</h2></div><div className="workflow-grid">
      <a className="workflow-action" href="#projects"><span className="action-icon" aria-hidden="true">▤</span><div><strong>Crear un proyecto</strong><small>BASE, AUTH y RBAC</small></div><span aria-hidden="true">→</span></a>
      <a className="workflow-action" href="#recipes"><span className="action-icon" aria-hidden="true">⊞</span><div><strong>Aplicar una receta</strong><small>Funcionalidades versionadas sin inferencia</small></div><span aria-hidden="true">→</span></a>
      <a className="workflow-action" href="#executions"><span className="action-icon" aria-hidden="true">▶</span><div><strong>Ejecutar una tarea</strong><small>Consulta y reparación de código</small></div><span aria-hidden="true">→</span></a>
    </div></section>
  </>;
}
