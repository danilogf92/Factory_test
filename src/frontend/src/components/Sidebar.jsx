import React from "react";
import {SECTIONS} from "../services/navigation.js";
export function Sidebar({active,theme,onThemeChange,apiReady}){
  return <aside className="sidebar">
    <a className="brand" href="#overview" aria-label="Learn IA Factory, resumen">
      <span className="logo" aria-hidden="true"><i/><i/><i/><i/></span>
      <span className="brand-copy"><strong>Learn IA Factory</strong><small>v0.8.1</small></span>
    </a>
    <nav className="nav-links" aria-label="Navegación principal">
      {SECTIONS.map(item=><a key={item.id} href={"#"+item.id} className={"nav-link "+(active===item.id?"active":"")} aria-current={active===item.id?"page":undefined}>
        <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
      </a>)}
    </nav>
    <div className="sidebar-bottom">
      <div className="sidebar-status"><span className={"dot "+(apiReady?"success":"warning")}/><span>{apiReady?"API local conectada":"API no confirmada"}</span></div>
      <button type="button" className="theme-switch" onClick={onThemeChange} aria-label={theme==="dark"?"Cambiar a tema claro":"Cambiar a tema oscuro"}>
        <span aria-hidden="true">{theme==="dark"?"☀":"◐"}</span><span>{theme==="dark"?"Tema claro":"Tema oscuro"}</span>
      </button>
    </div>
  </aside>;
}
