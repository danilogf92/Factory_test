import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins:[react()],
  server:{host:"127.0.0.1",port:21301,strictPort:true,proxy:{"/api":{target:"http://127.0.0.1:21300"}}},
  preview:{host:"127.0.0.1",port:21301,strictPort:true,proxy:{"/api":{target:"http://127.0.0.1:21300"}}}
});
