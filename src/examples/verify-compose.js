const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const {createTemplateManager}=require("../templates/manager");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"learn-compose-check-"));
try{
 const manager=createTemplateManager({workspace:path.join(tmp,"workspace")});
 for(const template of manager.catalog()){
  const project=manager.create({name:"check-"+template.id,template:template.id,version:template.version});
  const result=spawnSync("docker",["compose","--env-file",".env.development.example","-p","learn-compose-check-"+template.id,"-f","infrastructure/compose.yml","config","--quiet"],{cwd:project.path,stdio:"inherit",timeout:30000,windowsHide:true});
  if(result.error||result.status!==0)throw Error(template.id+": Compose config no verificado ("+(result.error?.code||result.status||result.signal)+")");
  console.log(template.name+" "+template.version+": Compose config validado");
 }
}catch(error){console.error(error.message);process.exitCode=1;}
finally{fs.rmSync(tmp,{recursive:true,force:true});}
