export async function readHealth(fetcher=globalThis.fetch,signal){
  const response=await fetcher("/api/ready",{signal,cache:"no-store"});
  if(response.status!==200&&response.status!==503)throw Error("Respuesta HTTP inesperada");
  const data=await response.json();
  if(!["UP","DOWN"].includes(data?.mongodb)||!["UP","DOWN"].includes(data?.redis))throw Error("Contrato inválido");
  const ready=data.mongodb==="UP"&&data.redis==="UP";
  if((response.status===200)!==ready||data.status!==(ready?"READY":"DEGRADED"))throw Error("Estado incoherente");
  return data;
}
