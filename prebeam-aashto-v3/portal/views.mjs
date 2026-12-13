import { brandMark, toolMark, bridgeDrawing } from "./marks.mjs";
import { catalog } from "./catalog.mjs";
export const esc = value => String(value).replace(/[&<>"']/g, ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const form = (url,content) => '<form method="post" action="'+url+'">'+content+'</form>';
const field=(text,name,type="text",extra="")=>'<label>'+text+'<input type="'+type+'" name="'+name+'" required '+extra+'></label>';
const username=field("Usuario","name","text",'autocomplete="username" maxlength="40"');
const password=(newPass=false)=>field("Contraseña","password","password",newPass?'minlength="12" maxlength="160" autocomplete="new-password"':'maxlength="160" autocomplete="current-password"');
const button=(name)=>'<button>'+name+'</button>';
const checks=(selected)=>'<fieldset><legend>Herramientas autorizadas</legend>'+catalog.map(t=>'<label class="check"><input type="checkbox" name="tool" value="'+t.id+'" '+(selected.includes(t.id)?"checked":"")+'>'+esc(t.title)+'</label>').join("")+'</fieldset>';

export function page(user,title,body) {
 return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PreBeam · '+esc(title)+'</title><link rel="icon" type="image/svg+xml" href="/prebeam.svg"><link rel="stylesheet" href="/portal.css"><script src="/portal-motion.js" defer></script><header><a class="brand" href="/" aria-label="PreBeam, inicio">'+brandMark+'<span class="lockup"><b>PREBEAM <sup>®</sup></b><small>Structural engineering tools</small></span></a><nav><a href="/">Catálogo</a>'+(user?.role==="admin"?'<a href="/admin">Administración</a>':user?.leadsCompany?'<a href="/empresa">Mi empresa</a>':'')+(user?'<a href="/proyectos">Proyectos</a><a href="/cuenta">'+esc(user.name)+'</a>'+form("/salir",button("Salir")):'<a href="/acceso">Ingresar</a>')+'</nav></header><main>'+body+'</main></html>';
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
function termSelect(editing) {
 const durations = Array.from({length:12}, (_,i) => {
   const n=i+1;
   return '<option value="'+n+'">'+(editing?"Añadir ":"")+(n===12?"1 año":n===1?"1 mes":n+" meses")+'</option>';
 }).join("");
 return '<label>Vigencia del acceso<select name="term">'+(editing?'<option value="keep">Conservar vigencia actual</option>':'')+durations+'<option value="unlimited">Sin vencimiento</option></select></label>';
}
function termLabel(user) {
 if(user.validUntil==null)return "Sin vencimiento";
 const date=new Intl.DateTimeFormat("es-HN",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Tegucigalpa"}).format(user.validUntil);
 return (user.validUntil<=Date.now()?"Venció el ":"Vence el ")+date+" (Honduras)";
}
function deleteUserControl(user, groups) {
 if(groups.some(group=>group.manager===user.name))
   return '<p>Para eliminar esta cuenta, designa primero otro administrador en <a href="/empresas">Empresas</a>.</p>';
 const confirmation='<label class="check"><input type="checkbox" name="confirm" value="yes" required>Confirmo que quiero eliminar a '+esc(user.name)+'.</label>';
 return '<details><summary>Eliminar usuario</summary><p>Se eliminarán la cuenta y sus proyectos personales, incluidos los compartidos, y se cerrarán sus sesiones. Los proyectos de empresa se conservarán.</p>'+
   form("/eliminar-usuario",hidden("name",user.name)+confirmation+'<button class="delete-user">Eliminar definitivamente</button>')+'</details>';
}
export function admin(user,users,message="",groups=[]) {
 const members=users.filter(u=>u.role!=="admin");
 const rows=members.map(u=>'<details><summary><strong>'+esc(u.name)+'</strong><span>'+esc(groups.find(g=>g.id===u.companyId)?.title || "Estudiante")+' · '+ (!u.active?"Sin acceso":u.validUntil!=null && u.validUntil<=Date.now()?"Vencido":"Activo")+' · '+u.tools.length+' herramientas · '+termLabel(u)+'</span></summary>'+form("/administrar",'<input type="hidden" name="name" value="'+esc(u.name)+'"><label class="check"><input name="active" type="checkbox" '+(u.active?'checked':'')+'>Cuenta activa</label>'+termSelect(true)+checks(u.tools)+'<label>Nueva contraseña (opcional)<input name="password" type="password" minlength="12" maxlength="160" autocomplete="new-password"></label>'+button("Guardar cambios"))+form("/asignar",hidden("name",u.name)+'<label>Tipo de cuenta<select name="company"><option value="">Estudiante</option>'+options(groups,u.companyId)+'</select></label>'+button("Guardar tipo de cuenta"))+deleteUserControl(u,groups)+'</details>').join("");
 return page(user,"Administración",'<small>Control de acceso</small><h1>Administración</h1>'+notice(message)+'<p><a href="/empresas">Administrar empresas y cupos →</a></p><div class="columns"><section class="panel"><h2>Usuarios ('+members.length+')</h2><p>Abre una cuenta para editar sus permisos, activarla o restablecer su contraseña.</p>'+(rows||'<p class="notice">Aún no hay cuentas de ingeniería.</p>')+'</section><section class="panel"><h2>Crear usuario</h2>'+form("/crear",username+password(true)+termSelect(false)+checks([])+button("Crear cuenta"))+'</section></div>');
}
export function account(user,message="") {
 return page(user,"Mi cuenta",'<section class="panel narrow"><small>'+esc(user.name)+'</small><h1>Mi cuenta</h1>'+notice(message)+(user.role==="admin"?"":"<p>"+termLabel(user)+"</p>")+form("/cuenta",field("Contraseña actual","old","password",'autocomplete="current-password"')+field("Nueva contraseña","password","password",'minlength="12" maxlength="160" autocomplete="new-password"')+button("Cambiar contraseña"))+'</section>');
}
export function toolBar(user, current) {
  const available = catalog.filter(tool => user.tools.includes(tool.id));
  if (available.length < 2) return "";
  return '<nav class="tool-switch" aria-label="Mis herramientas">' + available.map(tool =>
    '<a href="/tool/' + tool.id + '"' + (tool.id === current ? ' aria-current="page"' : "") + '>' + tool.title + "</a>"
  ).join("") + "</nav>";
}
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+esc(value)+'">';
const options=(groups,selected)=>groups.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===selected?'selected':'')+'>Empresarial · '+esc(g.title)+'</option>').join("");
function settings(group,users) {
 const eligible=users.filter(u=>u.role==="user" && (!u.companyId || u.companyId===group?.id));
 return form("/guardar-empresa",hidden("company",group?.id || "")+
   field("Nombre de la empresa","title","text",'maxlength="100" value="'+esc(group?.title || "")+'"')+
   field("Cupos totales","seats","number",'min="1" step="1" value="'+esc(group?.seats ?? 1)+'"')+
   '<label>Administrador interno<select name="manager" required><option value="">Selecciona una cuenta</option>'+
   eligible.map(u=>'<option '+(u.name===group?.manager?'selected':'')+' value="'+esc(u.name)+'">'+esc(u.name)+'</option>').join("")+
   '</select></label>'+button(group?"Guardar empresa":"Crear empresa"));
}
function addMember(group,used) {
 if(used>=group.seats)return '<p class="notice">Todos los cupos están ocupados.</p>';
 return '<h3>Agregar usuario</h3><p>La nueva cuenta recibe las herramientas y la fecha de vencimiento actuales del administrador interno.</p>'+
   form("/agregar-integrante",hidden("company",group.id)+username+password(true)+button("Agregar a la empresa"));
}
function roster(group,members) {
 return '<p>'+members.length+' de '+group.seats+' cupos ocupados</p><ul>'+
   members.map(u=>'<li>'+esc(u.name)+(u.name===group.manager?' · Administrador interno':'')+(u.active?'':' · Inactivo')+'</li>').join("")+'</ul>';
}
function deleteCompanyControl(group,count) {
 const affected=count===1?"1 cuenta asociada":count+" cuentas asociadas";
 return '<details><summary>Eliminar empresa</summary><p>Se eliminarán los proyectos de la empresa y su historial. Se conservarán las cuentas y sus proyectos personales. Se desactivará el acceso de todo el equipo y se cerrarán sus sesiones.</p>'+
   form("/eliminar-empresa",hidden("company",group.id)+'<label class="check"><input type="checkbox" name="confirm" value="yes" required>Confirmo que quiero eliminar '+esc(group.title)+' y desactivar '+affected+'.</label><button class="delete-user">Eliminar empresa definitivamente</button>')+'</details>';
}
export function enterpriseAdmin(user,users,groups,message="") {
 const rows=groups.map(group=>{
   const members=users.filter(u=>u.companyId===group.id);
   return '<details><summary><strong>'+esc(group.title)+'</strong><span>'+members.length+' / '+group.seats+' cupos</span></summary>'+
     roster(group,members)+settings(group,users)+addMember(group,members.length)+deleteCompanyControl(group,members.length)+'</details>';
 }).join("");
 return page(user,"Empresas",'<p><a href="/admin">← Administración</a></p><h1>Empresas</h1>'+notice(message)+
   '<div class="columns"><section class="panel"><h2>Empresas registradas</h2>'+(rows||'<p>Aún no hay empresas registradas.</p>')+
   '</section><section class="panel"><h2>Crear empresa</h2><p>Elige una cuenta activa como administrador interno. Si es nueva, <a href="/admin">créala en Usuarios</a> primero. Cada cuenta asignada ocupa un cupo, incluido el administrador.</p>'+
   settings(null,users)+'</section></div>');
}
export function teamPage(user,{group,members},message="") {
 return page(user,"Mi empresa",'<h1>'+esc(group.title)+'</h1>'+notice(message)+'<div class="columns"><section class="panel"><h2>Mi equipo</h2>'+
   roster(group,members)+'</section><section class="panel">'+addMember(group,members.length)+'</section></div>');
}
