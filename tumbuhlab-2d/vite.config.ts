import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "./",
  server: { port: 5217, strictPort: true },
  plugins: [
    react(),
    {
      name: "offline",
      apply: "build",
      generateBundle(_, bundle) {
        const files = [
          "./",
          "index.html",
          ...readdirSync("public"),
          ...Object.keys(bundle),
        ];
        const hash = createHash("sha256")
          .update(JSON.stringify(files))
          .digest("hex")
          .slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `
const prefix='tumbuhlab:'+self.registration.scope
const version=prefix+'${hash}'
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(c=>c.match(e.request,{ignoreSearch:true})).then(hit=>hit||fetch(e.request)))}
`,
        });
      },
    },
  ],
});
