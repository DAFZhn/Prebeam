import http from "node:http";
import {handle} from "./handler.mjs";
const port=Number(process.env.PREBEAM_PORT || 5173);
http.createServer(handle).listen(port,"127.0.0.1",()=>console.log("PreBeam disponible en http://localhost:"+port));
