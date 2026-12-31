const {ApiError}=require("../services/task-service");
const {TemplateError}=require("../../templates/manager");
function errors(err,req,res,next) {
  if (res.headersSent) return next(err);
  if ((err instanceof ApiError || err instanceof TemplateError)) return res.status(err.status).json({error:{code:err.code,message:err.message}});
  const known={
    "entity.parse.failed":[400,"INVALID_JSON","JSON inválido."],
    "entity.too.large":[413,"BODY_TOO_LARGE","Cuerpo demasiado grande."],
    "encoding.unsupported":[415,"ENCODING_UNSUPPORTED","Compresión no admitida."],
    "charset.unsupported":[415,"CHARSET_UNSUPPORTED","Codificación no admitida."],
  };
  const [status,code,message]=known[err.type]||[500,"INTERNAL_ERROR","Error interno del servidor."];
  res.status(status).json({error:{code,message}});
}
module.exports={errors};
