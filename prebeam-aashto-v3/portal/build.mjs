import { build } from "vite";
import { catalog } from "./catalog.mjs";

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