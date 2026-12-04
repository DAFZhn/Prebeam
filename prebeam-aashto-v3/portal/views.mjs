import { brandMark, toolMark, bridgeDrawing } from "./marks.mjs";
import { catalog } from "./catalog.mjs";
const esc = value => String(value).replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const form = (url,content) => '<form method="post" action="'+url+'">'+content+'</form>';
const field=(text,name,type="text",extra="")=>'<label>'+text+'<input type="'+type+'" name="'+name+'" required '+extra+'></label>';
const username=field("Usuario","name","text",'autocomplete="username" maxlength="40"');
const password=(newPass=false)=>field("Contraseña","password","password",newPass?'minlength="12" maxlength="160" autocomplete="new-password"':'maxlength="160" autocomplete="current-password"');
const button=(name)=>'<button>'+name+'</button>';
const checks=(selected)=>'<fieldset><legend>Herramientas autorizadas</legend>'+catalog.map(t=>'<label class="check"><input type="checkbox" name="tool" value="'+t.id+'" '+(selected.includes(t.id)?"checked":"")+'>'+esc(t.title)+'</label>').join("")+'</fieldset>';

export function page(user,title,body) {
 return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PreBeam · '+esc(title)+'</title><link rel="icon" type="image/svg+xml" href="/prebeam.svg"><link rel="stylesheet" href="/portal.css"><script src="/portal-motion.js" defer></script><header><a class="brand" href="/" aria-label="PreBeam, inicio">'+brandMark+'<span class="lockup"><b>PREBEAM <sup>®</sup></b><small>Structural engineering tools</small></span></a><nav><a href="/">Catálogo</a>'+(user?.role==="admin"?'<a href="/admin">Administración</a>':'')+(user?'<a href="/cuenta">'+esc(user.name)+'</a>'+form("/salir",button("Salir")):'<a href="/acceso">Ingresar</a>')+'</nav></header><main>'+body+'</main></html>';
}
export function home(user) {
 const cards = catalog.map(tool => {
   const allowed = user?.tools.includes(tool.id);
   const link = allowed ? "/tool/" + tool.id : user ? null : "/acceso";
   const content = '<div class="symbol">' + toolMark(tool.id) + '</div><small>' + tool.family + '</small><h2>' + tool.title + '</h2><p>' + tool.summary + '</p>';
   if (!link) return '<article class="tool-card">' + content + '<span class="muted">Acceso sin asignar</span></article>';
   return '<a class="tool-card" href="' + link + '" aria-label="' + (allowed ? tool.title : "Ingresar para usar " + tool.title) + '">' + content + '</a>';
 }).join("");
 return page(user,"Catálogo",'<section class="hero"><small>Cálculo estructural</small><h1>PRE<em>BEAM</em></h1><h2>Catálogo de herramientas</h2><p>Análisis y diseño de vigas pretensadas y elementos de puente.</p>'+bridgeDrawing+'</section><section class="cards">'+cards+'</section>');
}
export function access(register=false,message="") {
 return page(null,register?"Solicitar acceso":"Iniciar sesión",'<section class="panel narrow"><small>Acceso a PreBeam</small><h1>'+(register?"Solicitar acceso":"Iniciar sesión")+'</h1>'+notice(message)+(register?'<p>El administrador revisará tu cuenta y asignará las herramientas.</p>':'')+form(register?"/solicitar":"/acceso",username+password(register)+button(register?"Enviar solicitud":"Ingresar"))+'<a href="'+(register?"/acceso":"/solicitar")+'">'+(register?"Volver al inicio de sesión":"Solicitar una cuenta")+'</a></section>');
}
const notice=message=>message?'<p role="status" class="notice">'+esc(message)+'</p>':'';
export function admin(user,users,message="") {
 const members=users.filter(u=>u.role!=="admin");
 const rows=members.map(u=>'<details><summary><strong>'+esc(u.name)+'</strong><span>'+ (u.active?"Activo":"Sin acceso")+' · '+u.tools.length+' herramientas</span></summary>'+form("/administrar",'<input type="hidden" name="name" value="'+esc(u.name)+'"><label class="check"><input name="active" type="checkbox" '+(u.active?'checked':'')+'>Cuenta activa</label>'+checks(u.tools)+'<label>Nueva contraseña (opcional)<input name="password" type="password" minlength="12" maxlength="160" autocomplete="new-password"></label>'+button("Guardar cambios"))+'</details>').join("");
 return page(user,"Administración",'<small>Control de acceso</small><h1>Administración</h1>'+notice(message)+'<div class="columns"><section class="panel"><h2>Usuarios ('+members.length+')</h2><p>Abre una cuenta para editar sus permisos, activarla o restablecer su contraseña.</p>'+(rows||'<p class="notice">Aún no hay cuentas de ingeniería.</p>')+'</section><section class="panel"><h2>Crear usuario</h2>'+form("/crear",username+password(true)+checks([])+button("Crear cuenta"))+'</section></div>');
}
export function account(user,message="") {
 return page(user,"Mi cuenta",'<section class="panel narrow"><small>'+esc(user.name)+'</small><h1>Mi cuenta</h1>'+notice(message)+form("/cuenta",field("Contraseña actual","old","password",'autocomplete="current-password"')+field("Nueva contraseña","password","password",'minlength="12" maxlength="160" autocomplete="new-password"')+button("Cambiar contraseña"))+'</section>');
}
export function toolBar(user, current) {
  const available = catalog.filter(tool => user.tools.includes(tool.id));
  if (available.length < 2) return "";
  return '<nav class="tool-switch" aria-label="Mis herramientas">' + available.map(tool =>
    '<a href="/tool/' + tool.id + '"' + (tool.id === current ? ' aria-current="page"' : "") + '>' + tool.title + "</a>"
  ).join("") + "</nav>";
}
