// Operator-only CLI. Run inside the project's backend container after registering the chosen account.
import { MongoAuthStore } from "../auth/mongo-auth.store";
async function main(){
  const email=process.argv[2]?.trim().toLowerCase();
  if(process.argv.length!==3||!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)){
    console.error("Uso: node dist/rbac/bootstrap-admin.js correo");process.exitCode=1;return;
  }
  const store=new MongoAuthStore();
  try{
    if(!await store.bootstrapSuperAdmin(email)){
      console.error("No se promovió: cuenta User activa no encontrada o ya existe Super Admin.");process.exitCode=1;return;
    }
    console.log("Super Admin creado. Inicia sesión de nuevo.");
  }finally{await store.onModuleDestroy();}
}
main().catch(()=>{console.error("No se pudo confirmar la promoción.");process.exitCode=1;});
