// Render the actual React components through Vite SSR; no browser or mocked DOM.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {fileURLToPath} from "node:url";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createServer} from "vite";

const root=path.dirname(fileURLToPath(import.meta.url));
test("UI: vistas, navegación activa, formularios conservados y tema accesible",async t=>{
 const server=await createServer({root,server:{middlewareMode:true,hmr:false},appType:"custom"});
 t.after(()=>server.close());
 const {default:App}=await server.ssrLoadModule("/src/App.jsx");
 const cases={overview:"Resumen",executions:"Ejecuciones",projects:"Proyectos",recipes:"Recetas",system:"Sistema"};
 for(const [id,label] of Object.entries(cases)){
  globalThis.window={location:{hash:"#"+id}};
  try{
   const html=renderToStaticMarkup(React.createElement(App));
   assert.match(html,new RegExp('href="#'+id+'"[^>]*aria-current="page"'));
   assert.match(html,new RegExp("<h1>"+label+"</h1>"));
   assert.match(html,/aria-label="Cambiar a tema oscuro"/);
   assert.match(html,/id="project-name"/);
   assert.match(html,/id="recipe-choice"/);
   assert.match(html,/id="prompt"/);
   assert.match(html,/class="page-view" hidden=""/);
  }finally{delete globalThis.window;}
 }
 const html=renderToStaticMarkup(React.createElement(App));
 assert.match(html,/<h1>Resumen<\/h1>/);
});
test("UI: inventario real puede renderizar nombre, tamaños y diagnóstico degradado",async t=>{
 const server=await createServer({root,server:{middlewareMode:true,hmr:false},appType:"custom"});t.after(()=>server.close());
 const {SystemPanel}=await server.ssrLoadModule("/src/components/SystemPanel.jsx");
 const models=[{name:"qwen3:8b",size:1024**3}];
 const html=renderToStaticMarkup(React.createElement(SystemPanel,{models,queue:null,apiReady:true,ready:false,
  jobs:{},health:{data:{version:"0.8.1",ollama:{baseUrl:"http://127.0.0.1:11434",provider:"native",code:"PROVIDER_UNAVAILABLE",ready:false}}},
  catalog:{data:{models},loading:false,refresh(){}}}));
 assert.match(html,/qwen3:8b/);assert.match(html,/1 GiB/);assert.match(html,/PROVIDER_UNAVAILABLE/);assert.match(html,/11434/);
});
