import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { Plugin } from "vite";

const run = promisify(execFile);
const script = fileURLToPath(new URL("./calculate.ps1", import.meta.url));

export default function bridgeDeckPlugin(): Plugin {
  let running = false;
  return {
    name: "prebeam-bridge-deck",
    configureServer(server) {
      server.middlewares.use("/api/bridge-deck", async (req, res) => {
        const finish = (status: number, body: object) => {
          res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
          res.end(JSON.stringify(body));
        };
        const host = req.headers.host || "";
        const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
        const origin = req.headers.origin;
        if (!local || (origin && origin !== "http://" + host) ||
            req.method !== "POST" || req.headers["x-prebeam-local"] !== "1" ||
            req.headers["content-type"] !== "application/json") {
          return finish(403, { error: "El cálculo está disponible desde PreBeam en localhost." });
        }
        if (running) return finish(409, { error: "Excel está calculando otro caso." });
        running = true;
        let job: string | undefined;
        try {
          let body = "";
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 65536) return finish(413, { error: "Caso demasiado grande." });
          }
          const inputs: unknown = JSON.parse(body);
          if (!inputs || typeof inputs !== "object" || Array.isArray(inputs))
            return finish(400, { error: "Datos de entrada inválidos." });
          job = await mkdtemp(join(tmpdir(), "prebeam-deck-"));
          await writeFile(join(job, "inputs.json"), JSON.stringify(inputs));
          await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", script, "-Job", job],
            { windowsHide: true, timeout: 120000 });
          const result = JSON.parse(await readFile(join(job, "result.json"), "utf8"));
          const workbook = await readFile(join(job, "resultado.xlsm"));
          finish(200, { ...result, workbook: workbook.toString("base64") });
        } catch (error) {
          server.config.logger.error(String(error));
          finish(500, { error: "Excel no completó el cálculo. Comprueba la instalación de Excel de escritorio y revisa la terminal de PreBeam." });
        } finally {
          try {
            if (job) await rm(job, { recursive: true, force: true });
          } finally {
            running = false;
          }
        }
      });
    },
  };
}