const { resolveProvider } = require("../../config/ollama-provider");
const { createOllamaClient } = require("../../llm/ollama");
const { ApiError } = require("./task-service");
function createOllamaService({resolve=resolveProvider,request=globalThis.fetch}={}) {
  async function health() {
    let config;
    try {
      config=resolve();
      const result=await createOllamaClient({baseUrl:config.baseUrl,request}).checkHealth();
      return {ready:true,provider:config.provider,source:config.source,baseUrl:config.baseUrl,...result};
    } catch(error) {
      return {ready:false,...(config?{provider:config.provider,source:config.source,baseUrl:config.baseUrl}:{}),code:!config?"PROVIDER_CONFIG_INVALID":error.name==="InfrastructureError"?error.code:"PROVIDER_UNAVAILABLE"};
    }
  }
  async function models() {
    try {
      const config=resolve();
      const response=await request(new URL("/api/tags",config.baseUrl),{
        signal:AbortSignal.timeout(10000),redirect:"error",
      });
      if (!response.ok) throw new Error("Respuesta HTTP inválida");
      const data=await response.json();
      if (!Array.isArray(data.models) || data.models.length>1000) throw new Error("Inventario inválido");
      return data.models.map(item=>{
        if (!item || typeof item.name!=="string" || !Number.isSafeInteger(item.size) || item.size<0) throw new Error("Modelo inválido");
        return {name:item.name,size:item.size};
      });
    } catch {
      throw new ApiError(503,"MODEL_LIST_UNAVAILABLE","No se pudo consultar el inventario de Ollama.");
    }
  }
  return {health,models};
}
module.exports={createOllamaService};
