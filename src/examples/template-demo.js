const {createTemplateManager}=require("../templates/manager");
const manager=createTemplateManager();
try{
  const [command,name,template="base",version="1.0.0",...rest]=process.argv.slice(2);
  if(command==="list"&&!name)console.table(manager.catalog());
  else if(command==="projects"&&!name)console.table(manager.list());
  else if(command==="create"&&name&&!rest.length)console.table(manager.create({name,template,version}));
  else {console.error("Uso: npm run template -- list | projects | create nombre-proyecto [base|auth] [version]");process.exitCode=1;}
}catch(e){console.error(e.code||"ERROR",e.message);process.exitCode=1;}
