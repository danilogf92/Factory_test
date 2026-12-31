// El navegador consulta el mismo origen; Vite redirige /api al backend local.
export class RequestError extends Error {
  constructor(message, status = null) {
    super(message);
    this.status = status;
  }
}
export async function request(path, { body, signal, allowDegraded = false, fetcher = globalThis.fetch } = {}) {
  if (!path.startsWith("/api/")) throw new RequestError("Ruta de API inválida.");
  const deadline = AbortSignal.timeout(15000);
  const options = { signal: signal ? AbortSignal.any([signal,deadline]) : deadline, cache:"no-store" };
  if (body !== undefined) Object.assign(options,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  let response, data;
  try {
    response = await fetcher(path, options);
    data = await response.json();
  } catch {
    throw new RequestError("No se pudo confirmar la respuesta de la API. Comprueba el servidor.");
  }
  if (!response.ok && !(allowDegraded && response.status === 503 && data?.status === "DEGRADED")) {
    throw new RequestError(data?.error?.message || `Error HTTP ${response.status}`,response.status);
  }
  return data;
}
export const api = {
  recipes: signal => request("/api/recipes",{signal}),
  planRecipe: body => request("/api/recipes/plan",{body}),
  applyRecipe: body => request("/api/recipes/apply",{body}),
  templates: signal => request("/api/templates",{signal}),
  projects: signal => request("/api/projects",{signal}),
  createProject: body => request("/api/projects",{body}),
  health: signal => request("/api/health",{signal,allowDegraded:true}),
  models: signal => request("/api/models",{signal}),
  tasks: signal => request("/api/tasks",{signal}),
  create: body => request("/api/tasks",{body}),
  execute: id => request("/api/tasks/"+encodeURIComponent(id)+"/execute",{body:{}}),
  resume: () => request("/api/queue/resume",{body:{}}),
};
