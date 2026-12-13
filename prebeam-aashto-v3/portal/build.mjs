import { build } from "vite";
import { catalog } from "./catalog.mjs";

await build({configFile:false,build:{
  ssr:"portal/report.ts",outDir:"dist/reports",
  rollupOptions:{output:{entryFileNames:"report.mjs"}}
}});

await build({configFile:false,esbuild:{jsx:"automatic"},build:{
  outDir:"dist/plots",rollupOptions:{input:"portal/plots.tsx",output:{entryFileNames:"plots.js"}}
}});

for (const tool of catalog) {
  await build({
    build: { outDir: "dist/" + tool.id, emptyOutDir: true },
    plugins: [{
      name: "prebeam-single-tool",
      enforce: "pre",
      transform(_code, id) {
        if (!id.replaceAll("\\", "/").endsWith("/src/tools/registry.ts")) return;
        return 'import * as module from "./' + tool.module + '";' +
          'export const TOOLS = Object.values(module); export const findTool = () => TOOLS[0];';
      }
    }]
  });
}