import React from "react";
import {Signal} from "./Status.jsx";
import {formatBytes} from "../services/navigation.js";
export function SystemPanel({health,catalog,jobs,apiReady,ready,queue,models}){
  const ollama=health.data?.ollama;
  return <>
    <div className="signals">
      <Signal label="API Express" value={apiReady?"Conectada":jobs.error?"Desconectada":"Comprobando"} detail="Backend local" tone={apiReady?"success":"warning"}/>
      <Signal label="Ollama" value={ready?"Disponible":health.error||health.data?"No confirmado":"Comprobando"} detail={ollama?.baseUrl?ollama.baseUrl+(ollama.code?" · "+ollama.code:""):ollama?.code||"Sonda HTTP"} tone={ready?"success":"warning"}/>
      <Signal label="Cola de ejecución" value={queue?(queue.paused?"Pausada":queue.active?"Ocupada":"Libre"):"Sin datos"} detail={queue?queue.queued+" en espera · "+(queue.active?"1 activa":"0 activas"):"No consultada"} tone={queue&&!queue.paused?"success":"warning"}/>
      <Signal label="Modelos" value={catalog.data?String(models.length):"—"} detail={catalog.error?"Inventario no actualizado":"Catálogo del proveedor"} tone={catalog.data&&!catalog.error?"success":"warning"}/>
    </div>
    <div className="system-grid">
      <section className="panel"><div className="panel-head"><div><h2>Modelos locales</h2><p>Inventario comunicado por Ollama.</p></div><button className="secondary small" disabled={catalog.loading} onClick={catalog.refresh}>Actualizar modelos</button></div>
        {catalog.error&&<p className="notice warning" role="status">{catalog.error}{models.length?" Se muestra el último inventario conocido.":""}</p>}
        {models.length?<div className="table-wrap"><table><thead><tr><th>Modelo</th><th>Tamaño en disco</th></tr></thead><tbody>{models.map(model=><tr key={model.name}><td><strong>{model.name}</strong></td><td>{formatBytes(model.size)}</td></tr>)}</tbody></table></div>:<div className="empty">{catalog.loading?"Consultando catálogo…":"No hay modelos disponibles en el catálogo."}</div>}
      </section>
      <section className="panel"><div className="panel-head"><h2>Conexión</h2></div><dl className="system-details">
        <dt>Proveedor</dt><dd>{ollama?.provider||"—"}</dd><dt>Origen HTTP</dt><dd>{ollama?.baseUrl||"—"}</dd><dt>Configuración</dt><dd>{ollama?.source||"—"}</dd><dt>Estado</dt><dd>{ollama?.ready?"READY":ollama?.code||"No confirmado"}</dd><dt>Versión API</dt><dd>{health.data?.version||"—"}</dd></dl>
        {health.error&&<p role="alert" className="notice warning">{health.error}</p>}
        <p className="muted hint">El catálogo se actualiza automáticamente. El perfil se conserva en la configuración local de la fábrica.</p>
      </section>
    </div>
  </>;
}
