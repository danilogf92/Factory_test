const express=require("express");
const {taskController}=require("../controllers/task-controller");
function createRoutes(service,ollama,version) {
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
  return router;
}
module.exports={createRoutes};
