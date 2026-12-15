import { ProjectError } from "./projects.mjs";
import { library, detail, sharedPage, trashPage } from "./project-views.mjs";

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
    if(cloud && url==="/mantenimiento/papelera" && req.method==="GET"){
      if(!process.env.CRON_SECRET || req.headers.authorization!=="Bearer "+process.env.CRON_SECRET)return send(401,"");
      if(!limited("trash-cleanup",1))await accounts.projects(null,"cleanup");
      return send(204,"");
    }
    if(url.startsWith("/compartido/")){
      res.setHeader("Referrer-Policy","no-referrer");
      res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");
      const match=url.match(/^\/compartido\/([a-f0-9]{64})(?:\/([a-f0-9-]{36}))?$/);
      if(req.method!=="GET" || !match) return send(404,"Enlace no disponible");
      const [,key,calculation]=match;
      const data=await accounts.projects(null,"public",{token:key,calculation});
      return send(200,await sharedPage(key,data,calculation));
    }
    user=await accounts.identify(token);
    if(url==="/api/proyectos"){
      const json=(status,value)=>send(status,JSON.stringify(value),"application/json");
      if(!user)return json(401,{error:"Inicia sesión de nuevo."});
      if(req.method==="GET")return json(200,await accounts.projects(user.name,"list"));
      if(req.method!=="POST" || req.headers["content-type"]!=="application/json")return json(415,{error:"Formato inválido."});
      let body=req.body;
      if(body==null){
        const chunks=[];
        let size=0;
        for await(const chunk of req){
          size+=chunk.length;
          if(size>262144)return json(413,{error:"El cálculo supera 256 KB."});
          chunks.push(chunk);
        }
        body=Buffer.concat(chunks);
      }
      if(Buffer.isBuffer(body))body=body.toString();
      if(typeof body==="string"){
        try{body=JSON.parse(body);}catch{return json(400,{error:"Formato inválido."});}
      }
      if(!body || Buffer.byteLength(JSON.stringify(body))>262144)return json(413,{error:"Tamaño de cálculo inválido."});
      if(body.account!==user.name)return json(409,{error:"Cambió la sesión. Vuelve a abrir la herramienta."});
      return json(201,await accounts.projects(user.name,"save",body));
    }
    if(url==="/api/bridge-deck") {
      if(!user?.tools.includes("bridge-deck")) return send(403,JSON.stringify({error:"Acceso restringido."}),"application/json");
      if(req.method==="GET") return send(200,await readFile(new URL("../local/bridge-deck.xlsm",import.meta.url)),"application/vnd.ms-excel.sheet.macroEnabled.12");
      if(cloud) return send(405,"");
      return await bridge(req,res);
    }
    if(req.method==="GET"){
      if(url==="/report-plots.js")return send(200,await readFile(new URL("../dist/plots/plots.js",import.meta.url)),"application/javascript");
      if(url==="/portal-motion.js")return send(200,await readFile(new URL("motion.js",import.meta.url)),"application/javascript");
      if(url==="/tool-switch.css")return send(200,await readFile(new URL("switch.css",import.meta.url)),"text/css");
      if(url==="/prebeam.svg") return send(200,await readFile(new URL("prebeam.svg",import.meta.url)),"image/svg+xml");
      if(url==="/portal.css") return send(200,await readFile(new URL("portal.css",import.meta.url)),"text/css");
      if(url==="/")return send(200,home(user));
      if(url==="/acceso" || url==="/solicitar")return send(200,access(url==="/solicitar"));
      if(url==="/proyectos" || url.startsWith("/proyectos/")){
        if(!user)return redirect("/acceso");
        if(url==="/proyectos/papelera")return send(200,trashPage(user,await accounts.projects(user.name,"bin")));
        const project=url.split("/")[2];
        return send(200,project ? detail(user,await accounts.projects(user.name,"detail",{project})) :
          library(user,await accounts.projects(user.name,"list")));
      }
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
        const [,,,project,calculation,version]=url.split("/");
        let context={tool:id,account:user.name,company:!!user.companyId};
        if(calculation){
          const saved=await accounts.projects(user.name,"open",{project,calculation,version,tool:id});
          context={...context,...saved,calculation};
        }else if(project){
          const found=await accounts.projects(user.name,"detail",{project});
          if(!found.editable)throw new ProjectError();
          context={...context,project,projectTitle:found.project.title};
        }
        const projectData='<script type="application/json" id="project-data">'+JSON.stringify(context).replaceAll("<","\\u003c")+"</script>";
        const html=await readFile(new URL("../dist/"+id+"/index.html",import.meta.url),"utf8");
        const guard='<script>async function checkAccess(){try{const response=await fetch("/permiso/'+id+'",{cache:"no-store"});if(!response.ok)location.replace("/");else if(await response.text()!=='+JSON.stringify(signature)+')location.reload()}catch{location.replace("/")}};addEventListener("pageshow",checkAccess);addEventListener("focus",checkAccess);setInterval(checkAccess,15000)</script>';
        return send(200,html.replace('<html lang="es"','<html data-account="'+user.name+'" lang="es"').replace("</head>",'<link rel="icon" type="image/svg+xml" href="/prebeam.svg"><link rel="stylesheet" href="/tool-switch.css">'+guard+"</head>").replace("<body>",()=>"<body>"+projectData+toolBar(user,id)));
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
    if(url==="/proyectos" || url.startsWith("/proyectos/")){
      if(!user)return denied();
      const project=url.split("/")[2];
      if(project==="papelera"){
        const operation=data.get("operation");
        if(!["discard","restore","empty"].includes(operation)||data.get("confirm")!=="yes" ||
           (operation==="empty" && data.get("permanent")!=="yes"))
          throw new ProjectError("Confirma la operación antes de continuar.",400);
        const result=await accounts.projects(user.name,operation,{
          project:data.get("project"),kind:data.get("kind"),calculation:data.get("calculation"),
          scope:data.get("scope"),event:data.get("event"),stamp:data.get("stamp")
        });
        if(operation==="restore")return redirect("/proyectos/"+result.id+"#restaurado");
        if(operation==="discard" && data.get("kind")==="calculation")return redirect("/proyectos/"+result.id+"#eliminado");
        return redirect(operation==="empty"?"/proyectos/papelera#vacia":"/proyectos#eliminado");
      }
      const action=data.get("link")==="create"?"enableLink":data.get("link")==="remove"?"disableLink":"share";
      const result=await accounts.projects(user.name,project?action:"create",{
        project,projectTitle:data.get("projectTitle"),scope:data.get("scope"),
        member:data.get("member"),permission:data.get("permission")
      });
      return redirect("/proyectos/"+result.id+(project?"#compartir":""));
    }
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
      try{await accounts.create(name,pass,false,[]);}catch(e){
        if(e.code!=="USER_EXISTS")return send(400,access(true,(e.code ? "No se pudo completar la operación." : e.message)));
      }
      return send(201,access(false,"Solicitud recibida. Consulta con el administrador para confirmar el acceso a tu cuenta."));
    }
    if(url==="/cuenta" && user){
      const accountLimited=await limit("password:"+user.name,10);
      const clientLimited=await limit("password-ip:"+client,30);
      if(accountLimited || clientLimited)return send(429,account(user,"Demasiados intentos. Intenta en diez minutos."));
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
  } catch(error){
    if(error instanceof ProjectError){
      if(url.startsWith("/compartido/"))return send(404,page(null,"Enlace no disponible",
        '<section class="panel narrow"><h1>Enlace no disponible</h1><p>Revisa el enlace o solicita uno nuevo a quien compartió el proyecto.</p></section>'));
      if(url==="/api/proyectos")return send(error.status,JSON.stringify({error:error.message}),"application/json");
      return send(error.status,page(user,"Proyectos",'<p class="notice">'+error.message+'</p><a href="/proyectos">Volver a proyectos</a>'));
    }
    console.error(error.message);if(!res.headersSent)send(500,"No se pudo completar la operación.");else res.end();}
}
