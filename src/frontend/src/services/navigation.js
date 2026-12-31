export const SECTIONS=Object.freeze([
  {id:"overview",label:"Resumen",description:"Estado de la fábrica y actividad reciente.",icon:"▦"},
  {id:"executions",label:"Ejecuciones",description:"Crea tareas, consulta resultados y revisa la evidencia.",icon:"▶"},
  {id:"projects",label:"Proyectos",description:"Crea y consulta proyectos desde plantillas versionadas.",icon:"▤"},
  {id:"recipes",label:"Recetas",description:"Agrega funcionalidades a proyectos existentes.",icon:"⊞"},
  {id:"system",label:"Sistema",description:"Conexión con Ollama, catálogo de modelos y cola de ejecución.",icon:"◉"},
]);
export function sectionFromHash(hash){
  const id=typeof hash==="string"?hash.replace(/^#/,""):"";
  return SECTIONS.some(section=>section.id===id)?id:"overview";
}
export function preferredTheme(saved,systemDark=false){
  return saved==="light"||saved==="dark"?saved:systemDark?"dark":"light";
}
export function formatBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<0)return "—";
  if(!bytes)return "0 B";
  const units=["B","KiB","MiB","GiB","TiB"];
  const unit=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),units.length-1);
  return (bytes/(1024**unit)).toLocaleString("es",{maximumFractionDigits:unit===0?0:2})+" "+units[unit];
}
