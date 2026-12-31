const express=require("express");
const {version}=require("../../package.json");
const {createTaskService,ApiError}=require("./services/task-service");
const {createOllamaService}=require("./services/ollama-service");
const {createRoutes}=require("./routes");
const {localOnly}=require("./middleware/local-only");
const {createTemplateManager}=require("../templates/manager");
const {createRecipeManager}=require("../recipes/manager");
const {errors}=require("./middleware/errors");

function createApp({service=createTaskService(),ollama=createOllamaService(),templates=createTemplateManager(),recipes=createRecipeManager({templates})}={}) {
  const app=express();
  app.disable("x-powered-by");
  app.use(localOnly);
  app.use(express.json({limit:"16kb",inflate:false,strict:true}));
  app.use("/api",createRoutes(service,ollama,version,templates,recipes));
  app.use((req,res,next)=>next(new ApiError(404,"NOT_FOUND","Ruta no encontrada.")));
  app.use(errors);
  return app;
}
module.exports={createApp};
