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

export function library(user,rows){
  const groups=[["Mis proyectos",p=>p.owner===user.name],["Empresa",p=>p.company],["Compartidos conmigo",p=>p.owner && p.owner!==user.name]];
  const list=groups.map(([name,match])=>{
    const items=rows.filter(match);
    if(!items.length && name!=="Mis proyectos" && !(name==="Empresa" && user.companyId))return "";
    return `<section class="project-list"><h2>${name}</h2>${items.map(p=>`
      <a class="project-row" href="/proyectos/${p.id}">
        <div><small>${esc(scope(p,user))} · ${p.count} ${p.count===1?"cálculo":"cálculos"}</small>
        <strong>${esc(p.title)}</strong><p>${last(p.last)}</p></div><span aria-hidden="true">→</span>
      </a>`).join("") || "<p>Aún no hay proyectos aquí.</p>"}</section>`;
  }).join("");
  return page(user,"Proyectos",`<div class="projects"><h1>Proyectos</h1><div class="columns"><div>${list}</div>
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
    return `<section class="panel"><small>${esc(tool.title)}</small><h2>${esc(row.title)}</h2>
      <p>${last(row)}</p><a class="project-link" href="${href(p,row)}">Abrir versión ${row.version} →</a>
      <details><summary>Historial de cambios (${rows.length})</summary>
      ${rows.map(v=>`<a class="project-row" href="${href(p,v)}"><div><b>Versión ${v.version} · ${esc(v.author)}</b><p>${date(v.stamp)}</p></div><span>→</span></a>`).join("")}</details></section>`;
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
  return page(user,p.title,`<div class="projects"><a href="/proyectos">← Proyectos</a>
    <h1>${esc(p.title)}</h1><p>${esc(scope(p,user))} · ${editable?"Edición":"Solo lectura"} · ${last(history[0])}</p>
    <div class="columns"><div><h2>Cálculos</h2>${calculations || "<p>Aún no hay cálculos disponibles para tu cuenta.</p>"}</div>
    <div>${editable?`<section class="panel"><h2>Agregar cálculo</h2>${catalog.filter(t=>user.tools.includes(t.id)).map(t=>`<a class="project-row" href="/tool/${t.id}/${p.id}">${esc(t.title)} <span>→</span></a>`).join("")}</section>`:""}${share}</div></div></div>`);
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
        return `<section id="seccion-${index+1}"><small>02 · Informe de cálculo</small><h2>Gráficas</h2>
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
      return `<section id="seccion-${index+1}"><small>${String(index+1).padStart(2,"0")} · Informe de cálculo</small>
        <h2>${esc(name)}</h2><div class="report-scroll" tabindex="0">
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
      <span class="muted">Ver cálculo →</span></a>`).join("")||"<p>Aún no hay cálculos guardados.</p>"}</div></div>`;
  return page(null,heading,`<div class="report">${hero}${calculation?await tables(row):listing()}</div>`).replace("<title>",'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700;800;900&amp;family=IBM+Plex+Mono:wght@400;600&amp;display=swap"><title>');
}
