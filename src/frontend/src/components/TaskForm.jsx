import React,{useEffect,useState} from "react";
import {buildTask} from "../services/task-view.js";
export function TaskForm({models=[],modelsLoading,modelsError,refreshModels,onSubmit,busy,available}) {
  const [type,setType]=useState("text");
  const [model,setModel]=useState("");
  const [fallback,setFallback]=useState("");
  const [prompt,setPrompt]=useState("¿Cuánto es 2 + 2? Responde solo con el número.");
  const [expected,setExpected]=useState("4");
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!models.some(m=>m.name===model)) {
      setModel(models.find(m=>m.name==="qwen2.5-coder:7b")?.name||models[0]?.name||"");
    }
    if(fallback===model || !models.some(m=>m.name===fallback))setFallback("");
  },[models,model,fallback]);
  async function submit(event) {
    event.preventDefault();
    setError("");
    let input;
    try { input=buildTask({type,prompt,expected,model,fallbackModel:fallback}); }
    catch(e){setError(e.message);return;}
    // Los fallos de transporte se muestran una sola vez en App.
    try { await onSubmit(input); } catch {}
  }
  return <section className="panel form-panel">
    <div className="panel-head"><div><h2>Nueva tarea</h2><p>Define el trabajo y su criterio de aceptación.</p></div><span className="panel-mark" aria-hidden="true">+</span></div>
    <form onSubmit={submit}>
      <label htmlFor="type">Tipo de tarea</label>
      <select id="type" value={type} onChange={e=>setType(e.target.value)} disabled={busy}>
        <option value="text">Consulta con respuesta esperada</option>
        <option value="factorial">Reparación de código · Factorial</option>
      </select>
      {type==="text"?<>
        <div className="label-row"><label htmlFor="model">Modelo</label><button type="button" className="text-button" onClick={refreshModels} disabled={modelsLoading}>Actualizar modelos</button></div>
        <select id="model" value={model} onChange={e=>setModel(e.target.value)} required disabled={busy||!models.length}>
          {!models.length&&<option value="">{modelsLoading?"Cargando modelos…":"No hay modelos disponibles"}</option>}
          {models.map(m=><option value={m.name} key={m.name}>{m.name}</option>)}
        </select>
        {modelsError&&<p className="notice warning" role="status">{modelsError} {models.length?"Se muestra el último inventario.":""}</p>}
        <label htmlFor="fallback">Modelo alternativo <span className="muted">(opcional)</span></label>
        <select id="fallback" value={fallback} onChange={e=>setFallback(e.target.value)} disabled={busy}>
          <option value="">Sin alternativa</option>{models.filter(m=>m.name!==model).map(m=><option key={m.name}>{m.name}</option>)}
        </select>
        <label htmlFor="prompt">Prompt</label>
        <textarea id="prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={4000} rows={5} required disabled={busy}/>
        <div className="counter">{prompt.length}/4000</div>
        <label htmlFor="expected">Respuesta esperada</label>
        <input id="expected" value={expected} onChange={e=>setExpected(e.target.value)} maxLength={256} required disabled={busy}/>
      </>:<div className="recipe"><strong>Receta factorial</strong><p>El harness ejecuta seis pruebas confiables sobre el código inicial, solicita una corrección y verifica el nuevo candidato dentro de Docker.</p><span>Modelo fijado: qwen2.5-coder:7b</span></div>}
      {error&&<p role="alert" className="notice danger">{error}</p>}
      <button className="primary full" type="submit" disabled={busy||!available||(type==="text"&&(!model||Boolean(modelsError)))}>{busy?"Enviando…":"Crear y ejecutar tarea"} <span aria-hidden="true">→</span></button>
      {!available&&<p className="muted hint">Espera conexión confirmada con la API y Ollama.</p>}
    </form>
  </section>;
}
