import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiPort = Number(process.env.HARNESS_PORT || 21000);
const uiPort = Number(process.env.FRONTEND_PORT || 21001);
if (![apiPort,uiPort].every(port => Number.isInteger(port) && port >= 1024 && port <= 65535) || uiPort === apiPort) {
  throw new Error("Puertos locales inválidos o repetidos.");
}
const proxy = {
  "/api": {
    target: `http://127.0.0.1:${apiPort}`,
    // Conservar Host y Origin para que Express aplique su política local.
    changeOrigin: false,
  },
};
export default defineConfig({
  plugins: [react()],
  server: { host:"127.0.0.1", port:uiPort, strictPort:true, proxy },
  preview: { host:"127.0.0.1", port:uiPort, strictPort:true, proxy },
});
