const express=require("express");
const {taskController}=require("../controllers/task-controller");
function createRoutes(service,ollama,version,templates,recipes) {
  const router=express.Router();
  const tasks=taskController(service);
  router.get("/health",async(req,res)=>{
    const inference=await ollama.health();
    res.status(inference.ready?200:503).json({status:inference.ready?"READY":"DEGRADED",version,ollama:inference,queue:service.state()});
  });
  router.get("/models",async(req,res)=>res.json({models:await ollama.models()}));
  router.get("/tasks",tasks.list);
  router.post("/tasks",tasks.create);
  router.get("/tasks/:id",tasks.get);
  router.post("/tasks/:id/execute",tasks.execute);
  router.post("/queue/resume",tasks.resume);
  router.get("/templates",(req,res)=>res.json({templates:templates.catalog()}));
  router.get("/projects",(req,res)=>res.json({projects:templates.list()}));
  router.post("/projects",(req,res)=>res.status(201).json(templates.create(req.body)));
  router.get("/recipes",(req,res)=>res.json({recipes:recipes.catalog()}));
  router.post("/recipes/plan",(req,res)=>res.json(recipes.plan(req.body)));
  router.post("/recipes/apply",(req,res)=>res.status(201).json(recipes.apply(req.body)));
  return router;
}
module.exports={createRoutes};
