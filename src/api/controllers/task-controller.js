function taskController(service) {
  return {
    list:(req,res)=>res.json({tasks:service.list(),queue:service.state()}),
    get:(req,res)=>res.json(service.get(req.params.id)),
    create:(req,res)=>{
      const job=service.create(req.body);
      res.location("/api/tasks/"+job.id).status(201).json(job);
    },
    execute:(req,res)=>{
      const job=service.enqueue(req.params.id);
      res.location("/api/tasks/"+job.id).status(202).json(job);
    },
    resume:(req,res)=>res.status(202).json(service.resume()),
  };
}
module.exports={taskController};
