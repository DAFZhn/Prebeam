import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { catalog } from "./catalog.mjs";
import * as accounts from "./accounts.mjs";
import { home, access, admin, account, page, toolBar } from "./views.mjs";
import { bridge } from "./bridge.mjs";

const port=Number(process.env.PREBEAM_PORT || 5173);
const ids=new Set(catalog.map(t=>t.id));
const attempts=new Map();
function limited(key,limit) {
  const now=Date.now();
  for (const [k,v] of attempts) if (v.until<=now) attempts.delete(k);
  const entry=attempts.get(key) || {until:now+600000,count:0};
  attempts.set(key,entry); return ++entry.count>limit;
}
const cookie=(token,ttl)=>"prebeam_session="+token+"; HttpOnly; SameSite=Strict; Path=/; Max-Age="+ttl;
http.createServer(async(req,res)=>{
  const host=req.headers.host;
  const url=(req.url || "/").split("?")[0];
  const token=(req.headers.cookie || "").match(/(?:^|;\s*)prebeam_session=([0-9a-f]{64})(?:;|$)/)?.[1] || "";
  const user=accounts.identify(token);
  const send=(code,body,type="text/html; charset=utf-8")=>{res.writeHead(code,{"Content-Type":type});res.end(body);};
  const redirect=path=>{res.writeHead(303,{Location:path});res.end();};
  const denied=()=>send(403,page(user,"Acceso restringido","<h1>Acceso restringido</h1><p>Esta cuenta requiere autorización del administrador.</p>"));
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","same-origin");
  try {
    if(!["localhost:"+port,"127.0.0.1:"+port].includes(host)) return send(403,"Host inválido");
    if(req.method==="POST" && req.headers.origin!=="http://"+host) return send(403,"Origen inválido");
    if(url==="/api/bridge-deck") {
      if(!user?.tools.includes("bridge-deck")) return send(403,JSON.stringify({error:"Acceso restringido."}),"application/json");
      return await bridge(req,res);
    }
    if(req.method==="GET"){
      if(url==="/portal-motion.js")return send(200,await readFile(new URL("motion.js",import.meta.url)),"application/javascript");
      if(url==="/tool-switch.css")return send(200,await readFile(new URL("switch.css",import.meta.url)),"text/css");
      if(url==="/portal.css") return send(200,await readFile(new URL("portal.css",import.meta.url)),"text/css");
      if(url==="/")return send(200,home(user));
      if(url==="/acceso" || url==="/solicitar")return send(200,access(url==="/solicitar"));
      if(url==="/admin")return user?.role==="admin"?send(200,admin(user,accounts.list())):denied();
      if(url==="/cuenta")return user?send(200,account(user)):redirect("/acceso");
      if(url.startsWith("/tool/") || url.startsWith("/permiso/")){
        const id=url.split("/")[2];
        if(!ids.has(id))return send(404,"Herramienta desconocida");
        if(!user)return url.startsWith("/permiso/")?send(401,""):redirect("/acceso");
        if(!user.tools.includes(id))return denied();
        const signature = JSON.stringify([user.name, ...user.tools]);
        if(url.startsWith("/permiso/"))return send(200,signature,"application/json");
        const html=await readFile(new URL("../dist/"+id+"/index.html",import.meta.url),"utf8");
        const guard='<script>async function checkAccess(){try{const response=await fetch("/permiso/'+id+'",{cache:"no-store"});if(!response.ok)location.replace("/");else if(await response.text()!=='+JSON.stringify(signature)+')location.reload()}catch{location.replace("/")}};addEventListener("pageshow",checkAccess);addEventListener("focus",checkAccess);setInterval(checkAccess,15000)</script>';
        return send(200,html.replace('<html lang="es"','<html data-account="'+user.name+'" lang="es"').replace("</head>",'<link rel="stylesheet" href="/tool-switch.css">'+guard+"</head>").replace("<body>","<body>"+toolBar(user,id)));
      }
      return send(404,"Página desconocida");
    }
    if(req.method!=="POST")return send(405,"Método no permitido");
    if(!(req.headers["content-type"] || "").startsWith("application/x-www-form-urlencoded"))return send(415,"Formato inválido");
    let body="";for await(const chunk of req){body+=chunk;if(body.length>8192)return send(413,"Formulario demasiado grande");}
    const data=new URLSearchParams(body);
    const name=accounts.normalize(data.get("name")), pass=data.get("password") || "";
    const tools=[...new Set(data.getAll("tool").filter(id=>ids.has(id)))];
    if(url==="/salir"){accounts.logout(token);res.setHeader("Set-Cookie",cookie("",0));return redirect("/");}
    if(url==="/acceso"){
      if(limited("login:"+name,15) || limited("login-total",150))return send(429,access(false,"Demasiados intentos. Intenta en diez minutos."));
      const member=accounts.verify(name,pass);
      if(!member)return send(401,access(false,"Revisa tus credenciales o consulta si tu cuenta está activa."));
      accounts.logout(token);res.setHeader("Set-Cookie",cookie(accounts.session(name),28800));return redirect(member.role==="admin"?"/admin":"/");
    }
    if(url==="/solicitar"){
      if(limited("registro",12))return send(429,access(true,"Intenta más tarde."));
      try{accounts.create(name,pass,false,[]);}catch(e){return send(400,access(true,e.message));}
      return send(201,access(false,"Solicitud recibida. Tu administrador podrá activar el acceso."));
    }
    if(url==="/cuenta" && user){
      try{accounts.changePassword(user,data.get("old") || "",pass);}catch(e){return send(400,account(user,e.message));}
      res.setHeader("Set-Cookie",cookie("",0));return send(200,access(false,"Contraseña actualizada. Inicia sesión de nuevo."));
    }
    if(url==="/crear" || url==="/administrar"){
      if(user?.role!=="admin")return denied();
      try{if(url==="/crear")accounts.create(name,pass,true,tools);else accounts.manage(name,data.has("active"),tools,pass);}
      catch(e){return send(400,admin(user,accounts.list(),e.message));}
      return redirect("/admin");
    }
    return send(404,"Página desconocida");
  } catch(error){console.error(error.message);if(!res.headersSent)send(500,"No se pudo completar la operación.");else res.end();}
}).listen(port,"127.0.0.1",()=>console.log("PreBeam disponible en http://localhost:"+port));