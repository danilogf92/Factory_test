export class AuthError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
export async function authRequest(action,body,fetcher=fetch){
  if(!["register","login","me","logout"].includes(action))throw new Error("Operación desconocida");
  const read=action==="me";
  const response=await fetcher("/api/auth/"+action,{
    method:read?"GET":"POST",credentials:"same-origin",cache:"no-store",
    headers:read?{}:{"Content-Type":"application/json","X-Auth-Request":"1"},
    ...(read?{}:{body:JSON.stringify(body??{})}),
    signal:AbortSignal.timeout(10000)
  });
  if(response.status===204&&action==="logout")return null;
  if(!response.ok)throw new AuthError(response.status,
    ({400:"Revisa los datos ingresados.",401:"Credenciales o sesión inválidas.",403:"Solicitud no autorizada.",409:"No se pudo registrar el correo.",429:"Demasiados intentos. Intenta más tarde.",503:"Almacén de autenticación no disponible."})[response.status]||"No se pudo confirmar la operación.");
  if(action==="logout")throw new Error("Respuesta de cierre de sesión inválida.");
  const user=await response.json();
  if(typeof user?.id!=="string"||typeof user?.email!=="string"||typeof user?.name!=="string")throw new Error("Respuesta de autenticación inválida.");
  if(typeof user.roleId!=="string"||typeof user.roleName!=="string"||typeof user.active!=="boolean"||!Array.isArray(user.permissions)||!user.permissions.every(p=>typeof p==="string"))throw new Error("Perfil RBAC inválido.");
  return {id:user.id,email:user.email,name:user.name,roleId:user.roleId,roleName:user.roleName,permissions:user.permissions,active:user.active};
}
