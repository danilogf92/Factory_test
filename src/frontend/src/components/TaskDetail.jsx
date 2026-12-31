import React from "react";
import {Badge} from "./Status.jsx";
import {seconds,taskLabel} from "../services/task-view.js";
function Metrics({metrics}) {
  return <div className="metrics">{[
    ["Tiempo total",seconds(metrics.totalSeconds)],
    ["Carga",seconds(metrics.loadSeconds)],
    ["Generación",seconds(metrics.generationSeconds)],
    ["Tokens/s",Number.isFinite(metrics.tokensPerSecond)?metrics.tokensPerSecond.toFixed(2):"—"]
  ].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>;
}
export function TaskDetail({task,canExecute,busy,onExecute}) {
  if(!task)return <section className="panel detail-panel"><h2>Detalle de ejecución</h2><div className="empty"><p>Selecciona una tarea para consultar su evidencia.</p></div></section>;
  const result=task.result,history=result?.history||[];
  return <section className="panel detail-panel">
    <div className="panel-head"><div><h2>Detalle de ejecución</h2><p className="id">{task.id}</p></div><Badge status={task.status}/></div>
    <h3 className="detail-title">{taskLabel(task)}</h3>
    {task.status==="PENDING"&&<button className="primary" disabled={!canExecute||busy} onClick={()=>onExecute(task.id)}>Enviar tarea a la cola</button>}
    {task.status==="RUNNING"&&<p className="notice running" role="status"><span className="pulse"/>El harness está trabajando. Puedes consultar otras tareas sin repetir la solicitud.</p>}
    {task.status==="QUEUED"&&<p className="notice">La tarea espera un turno disponible.</p>}
    {result?.failure&&<p className="notice warning" role="alert"><strong>{result.failure.code}</strong> · {result.failure.message||result.reason}</p>}
    {result?.reason&&!result.failure&&<p className="notice">{result.reason}</p>}
    {typeof result?.response==="string"&&<div className="response"><label>Respuesta obtenida</label><pre>{result.response}</pre>{result?.validation&&<span className="muted">Esperado: {result.validation.expected??task.input?.expected}</span>}</div>}
    {result?.metrics&&<Metrics metrics={result.metrics}/>}
    {history.length>0&&<div className="table-wrap"><table><thead><tr><th>Intento</th><th>Resultado</th><th>Evidencia</th><th>Decisión</th></tr></thead><tbody>{history.map((h,i)=><tr key={i}><td>{h.attempt??i+1}</td><td><Badge status={h.status||(h.passed?"PASSED":"FAILED")}/></td><td>{h.testsPassed!==undefined?`${h.testsPassed??"—"} aprobadas · ${h.testsFailed??"—"} fallidas`:<span className="response-cell">{h.response??h.failure??"—"}</span>}</td><td>{h.action||"—"}</td></tr>)}</tbody></table></div>}
    {(result?.file||result?.candidate)&&<div className="path"><label>{result.file?"Candidato verificado":"Candidato conservado"}</label><code>{result.file||result.candidate}</code></div>}
    {result?.incidentPath&&<div className="path"><label>Incidente conservado</label><code>{result.incidentPath}</code></div>}
  </section>;
}
