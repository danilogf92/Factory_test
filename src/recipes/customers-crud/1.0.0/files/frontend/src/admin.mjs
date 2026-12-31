import {AuthError} from "./auth.mjs";
export function visibleSections(user){
  const permissions=new Set(user?.permissions||[]);
  return [["dashboard","Dashboard","dashboard:read"],["users","Usuarios","users:read"],["roles","Roles y permisos","roles:read"],["customers","Clientes","customers:read"]]
    .filter(([, , permission])=>permissions.has(permission)).map(([id,label])=>({id,label}));
}
export async function adminRequest(endpoint,method="GET",body,fetcher=fetch){
  if(!/^(?:(?:dashboard|users|roles)(?:\/[a-z0-9-]{1,48})?|customers(?:\/[a-z0-9-]{1,48}|\?page=[1-9][0-9]{0,3})?)$/.test(endpoint)||!["GET","POST","PATCH"].includes(method))throw new Error("Operación desconocida");
  const res=await fetcher("/api/admin/"+endpoint,{method,credentials:"same-origin",cache:"no-store",
    headers:method==="GET"?{}:{"Content-Type":"application/json","X-Auth-Request":"1"},
    ...(method==="GET"?{}:{body:JSON.stringify(body??{})}),signal:AbortSignal.timeout(10000)});
  if(!res.ok){
    const message=({400:"Revisa los datos ingresados.",401:"Tu sesión terminó. Inicia sesión nuevamente.",403:"No tienes permiso para esta operación.",404:"Registro no encontrado.",409:"Conflicto de datos. Actualiza la lista.",429:"Demasiados intentos. Espera un momento.",503:"Almacén no disponible."})[res.status]||"No se pudo confirmar la operación.";
    throw new AuthError(res.status,message);
  }
  return res.json();
}
