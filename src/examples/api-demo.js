const {setTimeout:wait}=require("node:timers/promises");
const port=Number(process.env.HARNESS_PORT||21000);
if (!Number.isInteger(port)||port<1024||port>65535) throw new Error("HARNESS_PORT inválido.");
const base="http://127.0.0.1:"+port;
async function request(path,body) {
  const options={signal:AbortSignal.timeout(15000)};
  if(body!==undefined)Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const res=await fetch(base+path,options);
  const result=await res.json();
  if(!res.ok)throw new Error(result.error?.message||"HTTP "+res.status);
  return result;
}
async function main(){
  const input=process.argv.includes("--factorial")?{type:"factorial"}:{
    type:"text",prompt:"¿Cuánto es 2 + 2? Responde solo con el número.",expected:"4",model:"qwen2.5-coder:7b",
  };
  const job=await request("/api/tasks",input);
  console.log("Tarea creada:",job.id);
  const route="/api/tasks/"+job.id;
  // Una sola solicitud POST; si se desconoce su resultado, se consulta el ID manualmente.
  await request(route+"/execute",{});
  const deadline=Date.now()+600000;
  let last="";
  while(Date.now()<deadline){
    const state=await request(route);
    if(state.status!==last){console.log("Estado:",state.status);last=state.status;}
    if(["PASSED","FAILED","STALLED","BLOCKED"].includes(state.status)){
      console.log(JSON.stringify(state.result,null,2));
      if(state.status!=="PASSED")process.exitCode=1;
      return;
    }
    await wait(1000);
  }
  console.error("Terminó la espera del cliente. La tarea puede seguir activa; consulta su ID.");
  process.exitCode=1;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
