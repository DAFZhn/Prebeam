
import { readFile } from "node:fs/promises";

import { catalog } from "./catalog.mjs";
const cloud = process.env.VERCEL === "1";
const accounts = cloud ? await import("./cloud-accounts.mjs") : await import("./accounts.mjs");
import { home, access, admin, account, page, toolBar, enterpriseAdmin, teamPage } from "./views.mjs";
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
const cookie=(token,ttl)=>"prebeam_session="+token+"; HttpOnly; SameSite=Strict; Path=/; Max-Age="+ttl+(cloud ? "; Secure" : "");
export async function handle(req,res){
  const host=req.headers.host;
  const url=(req.url || "/").split("?")[0];
  const token=(req.headers.cookie || "").match(/(?:^|;\s*)prebeam_session=([0-9a-f]{64})(?:;|$)/)?.[1] || "";

  const send=(code,body,type="text/html; charset=utf-8")=>{res.writeHead(code,{"Content-Type":type});res.end(body);};
  const redirect=path=>{res.writeHead(303,{Location:path});res.end();};
  let user;
  const adminPage=async (message="")=>admin(user,await accounts.list(),message,await accounts.companies.groups());
  const companiesPage=async (message="")=>enterpriseAdmin(user,await accounts.list(),await accounts.companies.groups(),message);
  const denied=()=>send(403,page(user,"Acceso restringido","<h1>Acceso restringido</h1><p>Esta cuenta requiere autorización del administrador.</p>"));
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","same-origin");
  try {
    if(!cloud && !["localhost:"+port,"127.0.0.1:"+port].includes(host)) return send(403,"Host inválido");
    if(req.method==="POST" && req.headers.origin!==(cloud ? "https://" : "http://")+host) return send(403,"Origen inválido");
    user=await accounts.identify(token);
    if(url==="/api/bridge-deck") {
      if(!user?.tools.includes("bridge-deck")) return send(403,JSON.stringify({error:"Acceso restringido."}),"application/json");
      if(cloud) return send(503,JSON.stringify({error:"El recálculo y la exportación de losa están disponibles en la edición Windows con Excel."}),"application/json");
      return await bridge(req,res);
    }
    if(req.method==="GET"){
      if(url==="/portal-motion.js")return send(200,await readFile(new URL("motion.js",import.meta.url)),"application/javascript");
      if(url==="/tool-switch.css")return send(200,await readFile(new URL("switch.css",import.meta.url)),"text/css");
      if(url==="/prebeam.svg") return send(200,await readFile(new URL("prebeam.svg",import.meta.url)),"image/svg+xml");
      if(url==="/portal.css") return send(200,await readFile(new URL("portal.css",import.meta.url)),"text/css");
      if(url==="/")return send(200,home(user));
      if(url==="/acceso" || url==="/solicitar")return send(200,access(url==="/solicitar"));
      if(url==="/admin")return user?.role==="admin"?send(200,await adminPage()):denied();
      if(url==="/empresas")return user?.role==="admin"?send(200,await companiesPage()):denied();
      if(url==="/empresa"){
        const team=user?.leadsCompany && await accounts.companies.team(user.name);
        return team?send(200,teamPage(user,team)):denied();
      }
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
        return send(200,html.replace('<html lang="es"','<html data-account="'+user.name+'" lang="es"').replace("</head>",'<link rel="icon" type="image/svg+xml" href="/prebeam.svg"><link rel="stylesheet" href="/tool-switch.css">'+guard+"</head>").replace("<body>","<body>"+toolBar(user,id)));
      }
      return send(404,"Página desconocida");
    }
    if(req.method!=="POST")return send(405,"Método no permitido");
    if(!(req.headers["content-type"] || "").startsWith("application/x-www-form-urlencoded"))return send(415,"Formato inválido");
    let body="";
    if (req.body != null) body = typeof req.body === "string" ? req.body : Buffer.isBuffer(req.body) ? req.body.toString() : new URLSearchParams(Object.entries(req.body).flatMap(([key,val]) => [].concat(val).map(v=>[key,v]))).toString();
    else for await(const chunk of req){body+=chunk;if(body.length>8192)return send(413,"Formulario demasiado grande");}
    if(body.length>8192)return send(413,"Formulario demasiado grande");
    const data=new URLSearchParams(body);
    const name=accounts.normalize(data.get("name")), pass=data.get("password") || "";
    const tools=[...new Set(data.getAll("tool").filter(id=>ids.has(id)))];
    const limit=cloud ? accounts.limited : limited;
    const client=cloud ? req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress : req.socket.remoteAddress;
    if(url==="/salir"){await accounts.logout(token);res.setHeader("Set-Cookie",cookie("",0));return redirect("/");}
    if(url==="/acceso"){
      if(await limit("login:"+name,15) || await limit("login-ip:"+client,150))return send(429,access(false,"Demasiados intentos. Intenta en diez minutos."));
      const member=await accounts.verify(name,pass);
      if(!member)return send(401,access(false,"Revisa tus credenciales o consulta si tu cuenta está activa y vigente."));
      await accounts.logout(token);res.setHeader("Set-Cookie",cookie(await accounts.session(name),28800));return redirect(member.role==="admin"?"/admin":"/");
    }
    if(url==="/solicitar"){
      if(await limit("registro:"+client,12))return send(429,access(true,"Intenta más tarde."));
      try{await accounts.create(name,pass,false,[]);}catch(e){return send(400,access(true,(e.code ? "No se pudo completar la operación." : e.message)));}
      return send(201,access(false,"Solicitud recibida. Tu administrador podrá activar el acceso."));
    }
    if(url==="/cuenta" && user){
      try{await accounts.changePassword(user,data.get("old") || "",pass);}catch(e){return send(400,account(user,(e.code ? "No se pudo completar la operación." : e.message)));}
      res.setHeader("Set-Cookie",cookie("",0));return send(200,access(false,"Contraseña actualizada. Inicia sesión de nuevo."));
    }
    if(url==="/eliminar-empresa"){
      if(user?.role!=="admin")return denied();
      if(data.get("confirm")!=="yes")return send(400,await companiesPage("Confirma la eliminación de la empresa."));
      try { await accounts.companies.removeCompany(data.get("company") || ""); }
      catch(e){return send(400,await companiesPage(e.code?"No se pudo eliminar la empresa.":e.message));}
      return redirect("/empresas");
    }
    if(url==="/eliminar-usuario"){
      if(user?.role!=="admin")return denied();
      if(data.get("confirm")!=="yes")return send(400,await adminPage("Confirma la eliminación de la cuenta."));
      try { await accounts.companies.removeUser(name); }
      catch(e){return send(400,await adminPage(e.code?"No se pudo eliminar el usuario.":e.message));}
      return redirect("/admin");
    }
    if(["/guardar-empresa","/asignar","/agregar-integrante"].includes(url)){
      const global=user?.role==="admin";
      if(!global && !(url==="/agregar-integrante" && user?.leadsCompany && data.get("company")===user.companyId))return denied();
      const id=data.get("company") || "";
      try {
        if(url==="/guardar-empresa")await accounts.companies.save(id,data.get("title") || "",Number(data.get("seats")),accounts.normalize(data.get("manager")));
        if(url==="/asignar")await accounts.companies.assign(name,id);
        if(url==="/agregar-integrante")await accounts.companies.add(user.name,id,name,pass);
      }catch(e){
        const message=e.code?"No se pudo guardar el cambio. Revisa los datos e intenta nuevamente.":e.message;
        if(global)return send(400,url==="/asignar"?await adminPage(message):await companiesPage(message));
        const team=await accounts.companies.team(user.name);
        return team?send(400,teamPage(user,team,message)):denied();
      }
      return redirect(global?(url==="/asignar"?"/admin":"/empresas"):"/empresa");
    }
    if(url==="/crear" || url==="/administrar"){
      if(user?.role!=="admin")return denied();
      try{if(url==="/crear")await accounts.create(name,pass,true,tools,data.get("term") ?? "unlimited");else await accounts.manage(name,data.has("active"),tools,pass,data.get("term") ?? "keep");}
      catch(e){return send(400,await adminPage(e.code ? "No se pudo completar la operación." : e.message));}
      return redirect("/admin");
    }
    return send(404,"Página desconocida");
  } catch(error){console.error(error.message);if(!res.headersSent)send(500,"No se pudo completar la operación.");else res.end();}
}
