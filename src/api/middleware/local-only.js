const {ApiError}=require("../services/task-service");
// Evitar peticiones de sitios externos al servicio local; no sustituye autenticación.
function localOnly(req,res,next) {
  const host=req.headers.host;
  if (!host || !/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i.test(host)) {
    return next(new ApiError(403,"HOST_FORBIDDEN","Solo se admite acceso local."));
  }
  const origin=req.headers.origin;
  if (origin && origin !== "http://"+host.toLowerCase()) {
    return next(new ApiError(403,"ORIGIN_FORBIDDEN","Origen externo no autorizado."));
  }
  if (req.method==="POST" && !req.is("application/json")) {
    return next(new ApiError(415,"JSON_REQUIRED","Usa Content-Type: application/json."));
  }
  res.set("Cache-Control","no-store");
  next();
}
module.exports={localOnly};
