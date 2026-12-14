import { useRef, useState, type FormEvent } from "react";
import { FolderOpen, Save, SaveAll } from "lucide-react";
import { projectContext as context } from "../lib/project";

type Destination = {id:string;title:string;organization?:string;owner?:string;permission?:string};
const field = "mt-1 block w-full rounded-md border border-[#aab29d] bg-white p-3 text-base font-normal";

export default function ProjectBar({state}:{state:object}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [choices,setChoices]=useState<Destination[]>([]);
  const [destination,setDestination]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [saved,setSaved]=useState(context);
  if(!saved)return null;
  const canUpdate=!!saved.calculation && saved.editable===true;
  const copyName=saved.title ? saved.title.slice(0,92)+" · Copia" : "";
  const actionStyle="flex items-center gap-2 rounded-md border border-[#191c16] px-3 py-2 font-bold disabled:opacity-60";
  async function open(){
    setMessage("");
    setBusy(true);
    try{
      const response=await fetch("/api/proyectos",{cache:"no-store"});
      if(!response.ok)throw Error("Vuelve a iniciar sesión para guardar.");
      const rows:Destination[]=await response.json();
      const writable=rows.filter(p=>p.permission!=="read");
      setChoices(writable);
      dialog.current?.querySelector("form")?.reset();
      setDestination(writable.find(p=>p.id===saved?.project)?.id ?? "");
      dialog.current?.showModal();
    }catch(error){setMessage((error as Error).message);}
    finally{setBusy(false);}
  }
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    await persist(new FormData(event.currentTarget));
  }
  async function persist(form?:FormData){
    const update=!form;
    if(!saved || busy || (update && !canUpdate))return;
    setBusy(true);
    setMessage("");
    try{
      const response=await fetch("/api/proyectos",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({account:saved.account,tool:saved.tool,state,scope:form?.get("scope"),
          title:form?.get("title"),projectTitle:form?.get("projectTitle"),project:update?saved.project:destination,
          calculation:update?saved.calculation:undefined,base:update?saved.version:0})});
      const result=await response.json();
      if(!response.ok)throw Error(result.error || "No se pudo guardar el cálculo.");
      const projectTitle=update?saved.projectTitle:choices.find(p=>p.id===destination)?.title || String(form?.get("projectTitle"));
      setSaved({...saved,...result,project:result.id,editable:true,projectTitle,
        title:update?saved.title:String(form?.get("title"))});
      window.history.replaceState(null,"","/tool/"+saved.tool+"/"+result.id+"/"+result.calculation+"/"+result.version+location.hash);
      dialog.current?.close();
      setMessage("Versión "+result.version+" guardada");
    }catch(error){setMessage((error as Error).message);}
    finally{setBusy(false);}
  }
  return <div className="project-strip no-print border-b border-[#c0c6b7] bg-[#fffffc]">
    <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <a className="flex items-center gap-2 font-bold" href="/proyectos"><FolderOpen size={17}/>Proyectos</a>
      {saved.project && <a className="project-trail" href={"/proyectos/"+saved.project}>
        <span>{saved.projectTitle}</span>{saved.title && <><span>{saved.title}</span><b>v{saved.version}</b></>}{saved.editable===false && <b>Solo lectura</b>}</a>}
      <span role="status" className="text-sm">{message}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {canUpdate && <button type="button" disabled={busy} onClick={()=>persist()}
          className={actionStyle+" bg-[#c7f36b] hover:bg-[#d7ff82]"}>
          <Save size={16}/>Guardar
        </button>}
        <button type="button" disabled={busy} onClick={open}
          className={actionStyle+(canUpdate?" bg-white hover:bg-[#f3f4ed]":" bg-[#c7f36b]")}>
          {saved.calculation ? <><SaveAll size={16}/>Guardar como</> : <><Save size={16}/>Guardar en proyecto</>}
        </button>
      </div>
    </div>
    <dialog ref={dialog} aria-labelledby="save-title" className="m-auto w-[min(92vw,28rem)] rounded-xl border bg-white text-[#191c16] backdrop:bg-black/50">
      <h2 id="save-title" className="bg-[#191c16] px-5 py-4 text-lg font-bold text-white">{saved.calculation?"Guardar como":"Guardar cálculo"}</h2>
      <form onSubmit={save} className="grid gap-4 p-5 text-sm font-semibold">
        <label>Destino<select className={field} value={destination} onChange={e=>{setDestination(e.target.value);setMessage("");}}>
          <option value="">Crear proyecto</option>
          {choices.map(p=><option value={p.id} key={p.id}>{p.organization || (p.owner===saved.account?"Personal":"Compartido")} · {p.title} · Nuevo cálculo</option>)}
        </select></label>
        {!destination && <>
          <label>Nombre del proyecto<input name="projectTitle" className={field} maxLength={100} required/></label>
          <label>Guardar en<select name="scope" className={field}><option value="private">Mi cuenta privada</option>
            {saved.company && <option value="company">Empresa · edición para todo el equipo</option>}</select></label>
        </>}
        <label>Nombre del cálculo<input key={saved.calculation} name="title" className={field} required maxLength={100} defaultValue={copyName} placeholder="Ej. Estribo norte"/></label>
        {message && <p role="alert" className="text-red-800">{message}</p>}
        <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={()=>{dialog.current?.close();setMessage("");}}>Cancelar</button>
          <button disabled={busy} className="rounded-md border bg-[#c7f36b] px-4 py-3 font-bold">{busy?"Guardando":saved.calculation?"Guardar copia":"Guardar"}</button></div>
      </form>
    </dialog>
  </div>;
}
