const fs=require("node:fs"),path=require("node:path");
const {randomUUID}=require("node:crypto");
function replace(target,bytes,mode){
  const temp=target+"."+randomUUID()+".tmp";
  try{fs.writeFileSync(temp,bytes,{flag:"wx",mode,flush:true});fs.renameSync(temp,target);}
  finally{try{fs.rmSync(temp,{force:true});}catch{/* retain temporary evidence if locked */}}
}
function create(target,bytes){
  // Exclusive publication prevents replacement if another process creates the target.
  const temp=target+"."+randomUUID()+".tmp";
  try{fs.writeFileSync(temp,bytes,{flag:"wx",flush:true});fs.linkSync(temp,target);}
  finally{try{fs.rmSync(temp,{force:true});}catch{/* retain temporary evidence if locked */}}
}
function applyFiles({project,state,receiptName,receipt,entries,checks,inspect,hash}){
  const journal=path.join(state,receipt.transaction),backup=path.join(journal,"backup");
  const touched=[],dirs=[];
  fs.mkdirSync(journal);fs.mkdirSync(backup);
  function parents(target){
    const missing=[];
    let dir=path.dirname(target);
    while(dir!==project&&!fs.existsSync(dir)){missing.push(dir);dir=path.dirname(dir);}
    for(const p of missing.reverse()){fs.mkdirSync(p);dirs.push(p);}
  }
  function writeJournal(status){replace(path.join(journal,"journal.json"),JSON.stringify({...receipt,status},null,2)+"\n",0o600);}
  try{
    // Save every original before touching any project file.
    for(const e of entries)if(e.actual.exists){
      const dest=path.join(backup,...e.path.split("/"));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,e.actual.bytes,{flag:"wx",flush:true});
    }
    writeJournal("PREPARED");
    for(const e of entries){
      const current=inspect(project,e.path);
      if((current.sha256??null)!==(e.actual.sha256??null))throw Error("Changed");
      parents(current.path);
      if(current.exists)replace(current.path,e.bytes,fs.statSync(current.path).mode);
      else create(current.path,e.bytes);
      touched.push(e);
    }
    for(const e of entries)if(inspect(project,e.path).sha256!==e.sha256)throw Error("Verification failed");
    for(const check of checks)if(inspect(project,check.path).sha256!==check.expected)throw Error("Dependency changed");
    writeJournal("APPLIED_PENDING_VERIFICATION");
    create(path.join(state,receiptName),JSON.stringify(receipt,null,2)+"\n");
  }catch(error){
    let incomplete=false;
    for(const e of touched.reverse()){
      try{
        const current=inspect(project,e.path);
        if(!current.exists||current.sha256!==e.sha256)throw Error("Externally changed");
        if(e.actual.exists){
          const original=fs.readFileSync(path.join(backup,...e.path.split("/")));
          if(hash(original)!==e.actual.sha256)throw Error("Backup invalid");
          replace(current.path,original,fs.statSync(current.path).mode);
        }else fs.unlinkSync(current.path);
      }catch{incomplete=true;}
    }
    for(const d of dirs.reverse())try{fs.rmdirSync(d);}catch{/* keep nonempty dirs */}
    try{writeJournal(incomplete?"RECOVERY_REQUIRED":"ROLLED_BACK");}catch{incomplete=true;}
    error.rollbackIncomplete=incomplete;throw error;
  }
}
module.exports={applyFiles};
