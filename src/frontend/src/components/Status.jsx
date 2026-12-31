import React from "react";
import {STATUSES} from "../services/task-view.js";
export function Badge({status}) {
  const item=STATUSES[status]||{label:status||"Desconocido",tone:"neutral",symbol:"?"};
  return <span className={"badge "+item.tone}><span aria-hidden="true">{item.symbol}</span>{item.label}</span>;
}
export function Signal({label,value,detail,tone}) {
  return <div className="signal"><div className="signal-label">{label}</div><strong><span className={"dot "+tone}/>{value}</strong><small>{detail}</small></div>;
}
