import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "./",
  server: { port: 5224, strictPort: true },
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
        const digest = createHash("sha256");
        for (const file of readdirSync("public"))
          digest.update(readFileSync("public/" + file));
        const hash = digest
          .update(JSON.stringify(files))
          .digest("hex")
          .slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `
const prefix='merdekalab:'+self.registration.scope
const version=prefix+'${hash}'
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(version).then(c=>c.match(e.request,{ignoreSearch:true,ignoreVary:true})).then(hit=>hit||fetch(e.request)))}
`,
        });
      },
    },
  ],
});
