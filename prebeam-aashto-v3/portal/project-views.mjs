import { week } from "./trash.mjs";
import { bridgeDrawing, toolMark } from "./marks.mjs";
import { Worker } from "node:worker_threads";
import { esc, page } from "./views.mjs";
import { catalog } from "./catalog.mjs";

const date = stamp => new Date(Number(stamp)).toLocaleString("es-HN",{
  dateStyle:"medium",timeStyle:"short",timeZone:"America/Tegucigalpa"
});
const scope = (p,user) => p.organization || (p.owner===user.name ? "Personal" : "Compartido por "+p.owner);
const last = row => row ? "Último cambio por "+esc(row.author)+" · "+date(row.stamp) : "Sin cálculos";
const href = (p,row) => "/tool/"+row.tool+"/"+p.id+"/"+row.id+"/"+row.version;

const binIcon='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>';
const binLink=`<a class="bin-link" href="/proyectos/papelera">${binIcon}Papelera</a>`;
const removedNotice=`<p class="bin-feedback" id="eliminado" role="status">Se movió a la papelera. <a href="/proyectos/papelera">Ver papelera</a></p>`;
function promptAction(id,label,heading,description,fields,action){
  const restore=fields.operation==="restore";
  return `<button type="button" class="bin-trigger ${restore?"restore":""}" data-confirm-dialog="${id}">${restore?"":binIcon}${label}</button>
    <dialog id="${id}" class="bin-dialog" role="alertdialog" aria-labelledby="${id}-title" aria-describedby="${id}-warning">
      <h2 id="${id}-title">${esc(heading)}</h2><p id="${id}-warning">${esc(description)}</p>
      <form method="post" action="/proyectos/papelera">
        ${Object.entries(fields).map(([k,v])=>`<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}
        ${fields.operation==="empty"?'<label class="check"><input type="checkbox" required name="permanent" value="yes">Entiendo que perderé estos datos definitivamente.</label>':""}
        <div class="bin-actions"><button type="button" data-cancel autofocus>Cancelar</button>
        <button name="confirm" value="yes" class="${restore?"":"delete-user"}">${action}</button></div>
      </form>
    </dialog>`;
}
function discardButton(p,row){
  const kind=row?"calculation":"project";
  const label=row?"Eliminar cálculo":"Eliminar proyecto";
  const description=row?
    "Se retirará este cálculo y todo su historial para quienes tengan acceso. Los demás cálculos y la herramienta seguirán disponibles.":
    "Se retirarán el proyecto, todos sus cálculos y sus historiales. Nadie podrá acceder, tampoco por enlace.";
  return promptAction("discard-"+(row?.id||p.id),label,`¿Eliminar «${row?.title||p.title}»?`,
    description+" Puedes restaurarlo durante 7 días. Después se eliminará definitivamente.",
    {operation:"discard",kind,project:p.id,...(row?{calculation:row.id}:{})},"Mover a la papelera");
}

export function trashPage(user,groups){
  const content=groups.map(({title,scope,stamp,rows})=>{
    const name=scope==="company"?"Empresa · "+title:"Personal";
    const items=rows.map(r=>{
      const calc=!!r.calculation;
      const tool=calc?catalog.find(t=>t.id===r.tool):null;
      const blocked=calc && r.parent_item;
      const label=calc?r.name:r.original;
      const warning=calc?"El cálculo y su historial volverán al proyecto «"+r.original+"».":"Se recuperarán el proyecto, sus cálculos y sus versiones. Los cálculos eliminados por separado seguirán en la papelera.";
      return `<li class="bin-row">
        <div><small>${calc?"Cálculo · "+esc(tool.title):"Proyecto completo"}</small>
          <h3>${esc(label)}</h3>${calc?"<p>Proyecto · "+esc(r.original)+"</p>":""}
          <p>Eliminado por ${esc(r.actor)} el ${date(r.removed)}</p>
          <p class="bin-expiry">Eliminación definitiva el ${date(Number(r.removed)+week)}</p>
          ${blocked?"<p>Restaura primero el proyecto para recuperar este cálculo.</p>":""}
        </div>
        ${blocked?"":promptAction("restore-"+r.event,"Restaurar","¿Restaurar «"+label+"»?",
          warning+" Los accesos y enlaces vigentes volverán a funcionar.",{operation:"restore",scope,event:r.event},"Restaurar")}
      </li>`;
    }).join("");
    const count=rows.length===1?"1 elemento":rows.length+" elementos";
    return `<section class="panel bin-group">
      <div class="bin-heading"><h2>${esc(name)}</h2>
      ${rows.length?promptAction("empty-"+scope,"Vaciar papelera","¿Vaciar la papelera de «"+name+"»?",
        "Se eliminarán definitivamente los datos de esta papelera ("+count+"), incluidos todos los cálculos y versiones de los proyectos eliminados. Esta acción no se puede deshacer.",
        {operation:"empty",scope,stamp},"Vaciar definitivamente"):""}</div>
      ${items?`<ul>${items}</ul>`:"<p>No hay elementos en esta papelera.</p>"}</section>`;
  }).join("");
  return page(user,"Papelera",`<div class="projects trash-view">
    <a href="/proyectos">← Proyectos</a><h1>Papelera</h1>
    <p>Los elementos se eliminan definitivamente después de 7 días. Las fechas se muestran en hora de Honduras.</p>
    <p class="bin-feedback" id="vacia" role="status">Se vació la papelera seleccionada.</p>${content}</div>`);
}

export function library(user,rows){
  const groups=[["Mis proyectos",p=>p.owner===user.name],["Empresa",p=>p.company],["Compartidos conmigo",p=>p.owner && p.owner!==user.name]];
  const list=groups.map(([name,match])=>{
    const items=rows.filter(match);
    if(!items.length && name!=="Mis proyectos" && !(name==="Empresa" && user.companyId))return "";
    return `<section class="project-list"><h2>${name}</h2>${items.map(p=>`
      <a class="project-row folder-row" href="/proyectos/${p.id}">
        <div><small>${esc(scope(p,user))} · ${p.count} ${p.count===1?"cálculo":"cálculos"}</small>
        <strong>${esc(p.title)}</strong><p>${last(p.last)}</p></div><span aria-hidden="true">→</span>
      </a>`).join("") || "<p>Aún no hay proyectos aquí.</p>"}</section>`;
  }).join("");
  return page(user,"Proyectos",`<div class="projects"><div class="bin-heading"><h1>Proyectos</h1>${binLink}</div>${removedNotice}<div class="columns"><div>${list}</div>
    <section class="panel"><h2>Nuevo proyecto</h2><form method="post" action="/proyectos">
    <label>Nombre del proyecto<input required name="projectTitle" maxlength="100" placeholder="Ej. Puente Las Flores"></label>
    ${user.companyId?'<label>Guardar en<select name="scope"><option value="private">Mi cuenta privada</option><option value="company">Empresa · todo el equipo puede editar</option></select></label>':'<input type="hidden" name="scope" value="private"><p>Solo tú podrás verlo hasta que lo compartas.</p>'}
    <button>Crear proyecto</button></form></section></div></div>`);
}

export function detail(user,{project:p,editable,history,members,canLink,token}){
  const versions=new Map();
  for(const row of history){
    if(!versions.has(row.id)) versions.set(row.id,[]);
    versions.get(row.id).push(row);
  }
  const calculations=Array.from(versions.values(),rows=>{
    const row=rows[0];
    const tool=catalog.find(t=>t.id===row.tool);
    return `<section class="panel calculation-panel"><div class="symbol">${toolMark(row.tool)}</div><small>${esc(tool.title)}</small><h2>${esc(row.title)}</h2>
      <p>${last(row)}</p><a class="project-link" href="${href(p,row)}">Abrir versión ${row.version} →</a>
      <details><summary>Historial de cambios (${rows.length})</summary>
      ${rows.map(v=>`<a class="project-row" href="${href(p,v)}"><div><b>Versión ${v.version} · ${esc(v.author)}</b><p>${date(v.stamp)}</p></div><span>→</span></a>`).join("")}</details>${canLink?discardButton(p,row):""}</section>`;
  }).join("");
  const invitations=p.owner===user.name ? `<h3>Usuarios de PreBeam</h3>
    <p>${members.length?"Escribe de nuevo el usuario para cambiar su permiso.":"Invita a una persona con cuenta y elige su permiso."}</p>
    <form method="post" action="/proyectos/${p.id}"><label>Usuario de PreBeam<input name="member" required maxlength="40"></label>
    <label>Permiso<select name="permission"><option value="read">Ver</option><option value="edit">Ver y editar</option></select></label>
    <button>Compartir</button></form>
    ${members.map(m=>`<form method="post" action="/proyectos/${p.id}" class="project-row"><span>${esc(m.member)} · ${m.permission==="read"?"Lectura":"Edición"}</span>
      <input type="hidden" name="member" value="${esc(m.member)}"><button name="permission" value="remove">Quitar acceso</button></form>`).join("")}`:"";
  const path="/compartido/"+token;
  const share=canLink?`<section class="panel" id="compartir"><h2>Compartir proyecto</h2>
    <h3>Enlace de solo lectura</h3>
    <p>Cualquier persona con el enlace podrá consultar sin cuenta la última versión de todos los cálculos, incluidos los que agregues después.</p>
    <form method="post" action="/proyectos/${p.id}">
    ${token?`<input aria-label="Enlace de solo lectura" id="share-url" readonly value="${path}">
      <button type="button" id="copy-link">Copiar enlace</button>
      <span role="status" id="copy-status"></span>
      <div class="link-actions"><a href="${path}" target="_blank" rel="noopener noreferrer">Vista previa ↗</a>
      <button class="deactivate" name="link" value="remove">Desactivar enlace</button></div>`:
      '<button name="link" value="create">Crear enlace</button>'}</form>
    ${invitations}</section>`:"";
  return page(user,p.title,`<div class="projects"><nav class="crumbs" aria-label="Ubicación"><a href="/proyectos">Proyectos</a><span aria-hidden="true">/</span><span>${esc(scope(p,user))}</span></nav>
    <div class="bin-heading"><h1>${esc(p.title)}</h1>${canLink?binLink:""}</div>
    ${removedNotice}<p id="restaurado" role="status" class="bin-feedback">Se restauró el elemento con su historial.</p><p>${esc(scope(p,user))} · ${editable?"Edición":"Solo lectura"} · ${last(history[0])}</p>
    <div class="columns"><div><h2>Cálculos</h2>${calculations || "<p>Aún no hay cálculos disponibles para tu cuenta.</p>"}</div>
    <div>${editable?`<section class="panel"><h2>Agregar cálculo</h2>${catalog.filter(t=>user.tools.includes(t.id)).map(t=>`<a class="project-row" href="/tool/${t.id}/${p.id}">${esc(t.title)} <span>→</span></a>`).join("")}</section>`:""}${share}${canLink?discardButton(p):""}</div></div></div>`);
}

let running=0;
async function tables(row){
  if(running>=4)return "<p>Hay varios informes en proceso. Vuelve a intentarlo en unos segundos.</p>";
  const worker=new Worker(new URL("../dist/reports/report.mjs",import.meta.url),{
    workerData:row,resourceLimits:{maxOldGenerationSizeMb:128},execArgv:[]
  });
  running++;
  try{
    const {sheets,plots}=await new Promise((resolve,reject)=>{
      worker.once("message",resolve);
      worker.once("error",reject);
      worker.once("exit",()=>resolve([]));
      const timer=setTimeout(()=>worker.terminate(),6000);
      worker.once("exit",()=>clearTimeout(timer));
    });
    if(!sheets?.length)throw Error();
    const numbers=new Intl.NumberFormat("es-HN",{maximumSignificantDigits:7});
    const format=v=>typeof v==="number"?numbers.format(v):typeof v==="boolean"?(v?"Sí":"No"):esc(v??"");
    if(plots)sheets.splice(1,0,{name:"Gráficas",graph:true});
    const index=sheets.map(({name},i)=>`<a href="#seccion-${i+1}"><b>${String(i+1).padStart(2,"0")}</b> ${esc(name)}</a>`).join("");
    const sections=sheets.map(({name,rows,graph},index)=>{
      if(graph){
        const json=JSON.stringify({tool:row.tool,plots}).replaceAll("<","\\u003c");
        return `<section tabindex="-1" id="seccion-${index+1}"><small>02 · Informe de cálculo</small><h2>Gráficas</h2>
          <div id="report-plots"><p>Para consultar las gráficas, activa JavaScript.</p></div>
          <script type="application/json" id="plot-series">${json}</script>
          <script type="module" src="/report-plots.js"></script></section>`;
      }
      const cols=Math.max(1,...rows.map(r=>r.length));
      const body=rows.map(cells=>{
        const values=cells.map(c=>typeof c==="object" && c?c.v:c);
        const filled=values.filter(v=>v!=null && v!=="");
        if(!filled.length)return "";
        const style=cells[0]?.s;
        if(filled.length===1 && typeof filled[0]==="string"){
          const kind=["title","muted","note","band"].includes(style)?style:"band";
          return `<tr><th class="${kind}" colspan="${cols}">${format(filled[0])}</th></tr>`;
        }
        const heading=style==="head"||style==="headGroup";
        const last=heading?values.length-1:values.findLastIndex(v=>v!=null && v!=="");
        return "<tr>"+values.slice(0,last+1).map((v,i)=>{
          if(heading)return `<th scope="col">${format(v)}</th>`;
          const type=cells[i]?.s;
          const cls=["ok","fail","warn","label"].includes(type)?type:typeof v==="number"?"number":"";
          return `<td class="${cls}" colspan="${i===last && typeof v==="string"?cols-i:1}">${format(v)}</td>`;
        }).join("")+"</tr>";
      }).join("");
      return `<section tabindex="-1" id="seccion-${index+1}"><small>${String(index+1).padStart(2,"0")} · Informe de cálculo</small>
        <h2>${esc(name)}</h2><div class="report-scroll" role="region" aria-label="${esc(name)}" tabindex="0">
        <table aria-label="${esc(name)}">${body}</table></div></section>`;
    }).join("");
    return `<nav aria-label="Secciones del informe" class="report-nav">${index}</nav>
      <div class="report-body">${sections}<p>El ingeniero responsable debe verificar los resultados.</p></div>`;
  }catch{
    return "<p>No se pudo generar el informe de esta versión. Pide al responsable que revise los datos guardados.</p>";
  }finally{
    await worker.terminate();
    running--;
  }
}

export async function sharedPage(key,{title,rows},calculation){
  const path="/compartido/"+key;
  const tool=r=>catalog.find(t=>t.id===r.tool);
  const row=rows[0];
  const heading=calculation?row.title:title;
  const hero=`<section class="hero">
    <small>◆ PreBeam · Solo lectura</small>
    <h1>${esc(heading)}</h1>
    <p>${calculation?esc(tool(row).title)+" · Versión "+row.version+" · "+date(row.stamp):"Última versión guardada de cada cálculo"}</p>
    ${calculation?`<a class="report-back" href="${path}">← ${esc(title)}</a>`:""}
    ${bridgeDrawing}</section>`;
  const listing=()=>`<div class="report-list"><small>◆ PreBeam · Proyecto</small><h2>Cálculos</h2>
    <div class="cards">${rows.map(r=>`<a class="tool-card" href="${path}/${r.id}">
      <div class="symbol">${toolMark(r.tool)}</div><small>${esc(tool(r).title)}</small>
      <h3>${esc(r.title)}</h3><p>Versión ${r.version} · ${date(r.stamp)}</p>
      </a>`).join("")||"<p>Aún no hay cálculos guardados.</p>"}</div></div>`;
  return page(null,heading,`<div class="report">${hero}${calculation?await tables(row):listing()}</div>`);
}
