const { resolveProvider, saveProvider } = require("../config/ollama-provider");

function main(args) {
  if (args.length === 1 && args[0] === "show") {
    console.table(resolveProvider());
  } else if (args.length === 2 && args[0] === "set") {
    console.log("Preferencia local guardada:");
    console.table(saveProvider(args[1]));
    console.log("Configuración efectiva:");
    const effective = resolveProvider();
    console.table(effective);
    if (effective.source === "environment") {
      console.warn("OLLAMA_URL tiene prioridad. Elimina esa variable para usar la preferencia local.");
    }
  } else {
    throw new Error("Uso: npm run ollama:config -- show | set windows | set native | set docker");
  }
}
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
