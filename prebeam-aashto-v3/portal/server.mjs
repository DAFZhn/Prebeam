import http from "node:http";
import {projects} from "./accounts.mjs";
import {handle} from "./handler.mjs";
const port=Number(process.env.PREBEAM_PORT || 5173);
const clean=()=>projects(null,"cleanup").catch(()=>console.error("Error al limpiar la papelera."));
clean();
setInterval(clean,60_000).unref();
http.createServer(handle).listen(port,"127.0.0.1",()=>console.log("PreBeam disponible en http://localhost:"+port));
