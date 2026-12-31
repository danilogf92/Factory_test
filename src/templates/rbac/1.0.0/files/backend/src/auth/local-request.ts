import type {IncomingMessage, ServerResponse} from "node:http";
// This starter is a loopback laboratory, not an Internet deployment.
export function localAuthRequest(req:IncomingMessage,res:ServerResponse,next:()=>void){
  if(!/^\/api\/(?:auth|admin)(?:\/|\?|$)/i.test(req.url||""))return next();
  res.setHeader("Cache-Control","no-store");
  const host=req.headers.host||"";
  const scheme=process.env.AUTH_COOKIE_SECURE==="true"?"https":"http";
  const origin=req.headers.origin;
  const allowed=/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i.test(host)&&(!origin||origin===scheme+"://"+host.toLowerCase());
  if(!allowed){
    res.statusCode=403;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");
    res.end(JSON.stringify({message:"Origen no autorizado."}));return;
  }
  if((req.method==="POST"||req.method==="PATCH")&&!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||"")){
    res.statusCode=415;res.setHeader("Content-Type","application/json");res.end(JSON.stringify({message:"Usa JSON."}));return;
  }
  if((req.method==="POST"||req.method==="PATCH")&&req.headers["x-auth-request"]!=="1"){
    res.statusCode=403;res.setHeader("Content-Type","application/json");res.end(JSON.stringify({message:"Solicitud no autorizada."}));return;
  }
  next();
}
