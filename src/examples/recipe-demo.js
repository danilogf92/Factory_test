const {createRecipeManager}=require("../recipes/manager");
const recipes=createRecipeManager();
function main(args){
  const [command,project,recipe,version,planId]=args;
  if(command==="catalog"&&args.length===1)return recipes.catalog();
  if(command==="plan"&&args.length===4)return recipes.plan({project,recipe,version});
  if(command==="apply"&&args.length===5)return recipes.apply({project,recipe,version,planId});
  throw Error("Uso: npm run recipe -- catalog | plan <proyecto> <receta> <versión> | apply <proyecto> <receta> <versión> <planId>");
}
if(require.main===module){
  try{const out=main(process.argv.slice(2));console.log(JSON.stringify(out,null,2));if(out.status==="CONFLICT")process.exitCode=1;}
  catch(e){console.error(e.code||"RECIPE_ERROR",e.message);process.exitCode=1;}
}
