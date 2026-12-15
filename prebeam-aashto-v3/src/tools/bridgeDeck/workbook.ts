import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";
import { sheets, keyOf, type Values } from "./model";

const escape = (s:string)=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

// Se conserva la plantilla completa (incluidos objetos, estilos y VBA). Solo cambian
// las entradas y los valores en caché. Las fórmulas siguen siendo las de Excel.
export function populateWorkbook(template:Uint8Array, values:Values) {
  const files=unzipSync(template);
  const strings=Array.from(strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g),m=>m[1]);
  for(const sheet of sheets){
    const path="xl/worksheets/sheet"+sheet.id+".xml";
    const updates=new Map(sheet.cells.filter(cell=>cell.f || cell.edit).map(cell=>[cell.a,cell]));
    const xml=strFromU8(files[path]).replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,
      (original,address:string,attrs:string,inner:string="")=>{
        const cell=updates.get(address);
        if(!cell)return original;
        updates.delete(address);
        const key=keyOf(sheet.id,address);
        const value=values[key]??(cell.edit?cell.v:null);
        if(value===null || (typeof value==="number"&&!Number.isFinite(value)))throw Error("Resultado inválido en "+key);
        let text=escape(String(value)), type="";
        if(typeof value==="string" && cell.edit){
          const index=strings.indexOf("<t>"+value+"</t>");
          if(index<0)throw Error("Nivel de prueba inválido");
          text=String(index);
          type=' t="s"';
        }else if(typeof value==="string")type=' t="str"';
        else if(typeof value==="boolean"){type=' t="b"';text=value?"1":"0"}
        const body=inner.replace(/<v(?:\/>|>[\s\S]*?<\/v>)/,"");
        return '<c r="'+address+'"'+attrs.replace(/ t="[^"]*"/,"")+type+'>'+body+'<v>'+text+'</v></c>';
      });
    if(updates.size)throw Error("La plantilla no corresponde a "+sheet.name);
    files[path]=strToU8(xml);
  }
  return zipSync(files,{level:3});
}

export async function downloadWorkbook(values:Values) {
  const response=await fetch("/api/bridge-deck",{cache:"no-store"});
  if(!response.ok)throw Error("No se pudo obtener la plantilla. Revisa tu sesión.");
  const data=populateWorkbook(new Uint8Array(await response.arrayBuffer()),values);
  const url=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:"application/vnd.ms-excel.sheet.macroEnabled.12"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="PreBeam-Losa-Barrera-Diafragma-Baranda.xlsm";
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),10000);
}
