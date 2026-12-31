const { createApp }=require("./app");
const port=Number(process.env.HARNESS_PORT||21000);
if (!Number.isInteger(port)||port<1024||port>65535) throw new Error("HARNESS_PORT inválido.");
const server=createApp().listen(port,"127.0.0.1",()=>console.log("Harness API: http://127.0.0.1:"+port));
server.on("error",error=>{console.error("No se pudo iniciar la API:",error.code||"ERROR");process.exitCode=1;});
