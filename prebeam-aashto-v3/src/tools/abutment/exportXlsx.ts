import { SheetBuilder,num,yesNo } from "../../lib/excelCommon";
import { buildXlsx,downloadXlsx,type Cell } from "../../lib/xlsx";
import {memory} from "./memory";
import type {AbutmentInput,AbutmentResult} from "./engine/abutment";
import { chartData } from "./chartData";
import type {SheetChart} from "../../lib/xlsxCharts";

const inputGroups = {
  "Identificación": ["projectName","engineer","date"],
  "Geometría del estribo": ["hs","tTop","tBot","B","Lt","hf","Df","xb"],
  "Empuje de tierras y cimentación": ["method","gammaB","phiB","delta","beta","gammaF","phiF","mu","qa","qn","phiBearing","phiSliding","phiPassive","usePassive","includeToeSoil"],
  "Acciones y sismo": ["DCsup","DWsup","LLsup","BR","yBR","useLS","heqOverride","kh","kv"],
  "Materiales y armado": ["fc","fy","gammaC","coverStem","coverFoot","dbStem","dbHeel","dbToe"],
  "Factores mínimos de servicio": ["fsOvertMin","fsSlideMin"]
} satisfies Record<string,(keyof AbutmentInput)[]>;

function reportCharts(i: AbutmentInput,r: AbutmentResult,memo: SheetBuilder) {
  const charts: SheetChart[]=[];
  const {pData,stem,stemAs,ratios,earth,contrib}=chartData(i,r);
  function add<T>(title:string, data:T[], category:(d:T)=>string|number, series: [string,(d:T)=>number][],kind:SheetChart["kind"]="line"){
    if(!data.length) return;
    charts.push({row:memo.next,title,kind,categories:data.map(category),series:series.map(([name,value])=>({name,values:data.map(value)}))});
    for(let row=0;row<15;row++) memo.blank();
  }
  memo.band("Gráficas de cálculo");
  add("Presión de contacto (kPa) · x desde la puntera (m)",pData,d=>d.x,[...r.combos.map((c):[string,(d:Record<string,number>)=>number]=>[c.def.id,d=>d[c.def.id]]),["qa",()=>i.qa]]);
  add("Demanda / capacidad",ratios,d=>d.name,[["Excentricidad",d=>d.Excentricidad],["Deslizamiento",d=>d.Deslizamiento],["Capacidad portante",d=>d["Capacidad portante"]]],"bar");
  add("Vástago · profundidad (m)",stem,d=>d.z,[["Mu (kN·m/m)",d=>d.Mu],["Ms (kN·m/m)",d=>d.Ms],["Vu (kN/m)",d=>d.Vu]]);
  add("Acero del vástago (mm²/m) · profundidad (m)",stemAs,d=>d.z,[["Requerido",d=>d.req],["Provisto",d=>d.prov]]);
  for(const [title,data] of [["Talón",r.heelDiagram],["Puntera",i.Lt>0?r.toeDiagram:[]]] as const)
    add(title+" · distancia (m)",data,d=>d.x,[["M (kN·m/m)",d=>d.M],["V (kN/m)",d=>d.V]]);
  add("Empuje lateral (kPa) · profundidad (m)",earth,d=>d.z,[["Tierra",d=>d.Tierra],["Sobrecarga",d=>d.LS],["Total",d=>d.Tierra+d.LS]]);
  add("Momentos por carga · Resistencia Ia (kN·m/m)",contrib,d=>d.name,[["Resistente",d=>d.Resistente],["Volcante",d=>d.Volcante]],"bar");
  return charts;
}

const fields: Record<string,string[]>={
  "method": [
    "Teoría de empuje",
    ""
  ],
  "fsOvertMin": [
    "FS mín. volcamiento (servicio)",
    ""
  ],
  "fsSlideMin": [
    "FS mín. deslizamiento (servicio)",
    ""
  ],
  "projectName": [
    "Proyecto / estribo",
    ""
  ],
  "engineer": [
    "Ingeniero responsable",
    ""
  ],
  "date": [
    "Fecha",
    ""
  ],
  "hs": [
    "Altura del vástago hs",
    "m"
  ],
  "tTop": [
    "Espesor superior tTop",
    "m"
  ],
  "tBot": [
    "Espesor en la base tBot",
    "m"
  ],
  "hf": [
    "Espesor de zapata hf",
    "m"
  ],
  "B": [
    "Ancho de zapata B",
    "m"
  ],
  "Lt": [
    "Longitud de puntera Lt",
    "m"
  ],
  "Df": [
    "Relleno sobre puntera Df",
    "m"
  ],
  "xb": [
    "Eje de apoyos xb (desde la punta)",
    "m"
  ],
  "gammaB": [
    "γ relleno",
    "kN/m³"
  ],
  "phiB": [
    "φ relleno",
    "°"
  ],
  "delta": [
    "δ fricción muro-suelo",
    "°"
  ],
  "beta": [
    "β pendiente del relleno",
    "°"
  ],
  "gammaF": [
    "γ suelo de fundación",
    "kN/m³"
  ],
  "phiF": [
    "φ suelo de fundación",
    "°"
  ],
  "mu": [
    "μ = tan δb (base-suelo)",
    ""
  ],
  "qa": [
    "qa admisible (servicio)",
    "kPa"
  ],
  "qn": [
    "qn nominal (LRFD)",
    "kPa"
  ],
  "phiBearing": [
    "φ capacidad portante",
    ""
  ],
  "phiSliding": [
    "φ deslizamiento (φτ)",
    ""
  ],
  "phiPassive": [
    "φ empuje pasivo (φep)",
    ""
  ],
  "usePassive": [
    "Considerar empuje pasivo frente a la zapata",
    ""
  ],
  "includeToeSoil": [
    "Incluir peso del relleno sobre la puntera",
    ""
  ],
  "DCsup": [
    "DC superestructura",
    "kN/m"
  ],
  "DWsup": [
    "DW superficie de rodadura",
    "kN/m"
  ],
  "LLsup": [
    "LL + IM carga viva",
    "kN/m"
  ],
  "BR": [
    "BR frenado",
    "kN/m"
  ],
  "yBR": [
    "Altura de BR sobre la base yBR",
    "m"
  ],
  "heqOverride": [
    "h_eq manual (0 = automático)",
    "m"
  ],
  "useLS": [
    "Considerar sobrecarga LS",
    ""
  ],
  "kh": [
    "kh coeficiente horizontal",
    ""
  ],
  "kv": [
    "kv coeficiente vertical",
    ""
  ],
  "fc": [
    "f'c",
    "MPa"
  ],
  "fy": [
    "fy",
    "MPa"
  ],
  "gammaC": [
    "γ concreto",
    "kN/m³"
  ],
  "coverStem": [
    "Recubrimiento vástago",
    "m"
  ],
  "coverFoot": [
    "Recubrimiento zapata",
    "m"
  ],
  "dbStem": [
    "Ø barra vástago",
    "mm"
  ],
  "dbHeel": [
    "Ø barra talón",
    "mm"
  ],
  "dbToe": [
    "Ø barra puntera",
    "mm"
  ]
};
const number=(v:number):Cell=>Number.isFinite(v)?num(v,"n3"):"—";
const status=(ok:boolean):Cell=>({v:ok?"Cumple":"No cumple",s:ok?"ok":"fail"});
export function buildSheets(i:AbutmentInput,r:AbutmentResult){
 function sheet(title:string,cols:number){const b=new SheetBuilder(cols);b.band("PREBEAM   /   PUENTES     ·     AASHTO LRFD");b.title(title);b.muted(i.projectName+" · Estribo en voladizo · "+i.date);b.blank();return b;}
 const sum=sheet("Resumen",4);sum.band("Proyecto");sum.kv("Proyecto",i.projectName);sum.kv("Ingeniero",i.engineer);sum.kv("Teoría de empuje",i.method);sum.band("Resultados");sum.kv("Estabilidad, flexión y cortante",status(r.allOk));sum.kv("Volumen de concreto",number(r.concreteVolume),"m³/m");for(const warning of r.warnings)sum.note(warning);
 const data=sheet("Datos de entrada",3);
 for(const [group,keys] of Object.entries(inputGroups)){
   data.band(group);
   data.head("Parámetro","Valor","Unidad");
   for(const key of keys){
     const [label,unit]=fields[key], v=i[key];
     const display = typeof v==="number" ? num(v,Number.isInteger(v)?"int":Number.isInteger(v*100)?"n2":"n4") :
       {v:typeof v==="boolean"?yesNo(v):key==="method"?v[0].toUpperCase()+v.slice(1):v||"—",s:"text" as const};
     const row=data.add([{v:label,s:"label"},display,{v:unit||"—",s:"textC"}]);
     data.heights[row]=19;
   }
 }
 const loads=sheet("Cargas",6);loads.head("Acción","Descripción","V (kN/m)","H (kN/m)","x (m)","y (m)");for(const a of r.items)loads.add([a.key,a.name,...[a.V,a.H,a.x,a.y].map(number)]);
 const checks=sheet("Estabilidad",8);checks.head("Combinación","e (m)","Límite e (m)","Excentricidad","H (kN/m)","Capacidad (kN/m)","Deslizamiento","Capacidad portante");for(const c of r.combos)checks.add([c.def.name,number(c.e),number(c.eLim),status(c.eOk),number(c.H),number(c.slideCap),status(c.slideOk),status(c.bearingOk)]);
 const steel=sheet("Armado",8);steel.head("Sección","Mu (kN·m/m)","Vu (kN/m)","As req. (mm²/m)","As prov. (mm²/m)","Flexión","Cortante","Fisuración");for(const a of [r.stem,r.heel,...(i.Lt>0?[r.toe]:[])])steel.add([a.label,...[a.Mu,a.Vu,a.AsReq,a.AsProv].map(number),status(a.flexOk),status(a.shearOk),status(a.crackOk)]);
 const memo=sheet("Memoria",3);for(const g of memory(i,r)){memo.band(g.title);for(const line of g.lines){
   const sep=line.indexOf(" = ",line.startsWith("Ka (Coulomb")?line.indexOf(")"):0);
   if(sep<0){memo.note(line);continue;}
   const name=line.slice(0,sep), detail=line.slice(sep+3);
   const row=memo.add([{v:name,s:"label"},{v:detail,s:"wrap"}]);
   memo.merges.push("B"+row+":C"+row);
   memo.heights[row]=Math.max(26,17*Math.ceil(detail.length/66),17*Math.ceil(name.length/32));
 }}
 const charts=reportCharts(i,r,memo);
 return [sum.toSheet("Resumen",{widths:[40,48,14,22]}),data.toSheet("Datos de entrada",{widths:[44,32,15],tabColor:"98BD4E",freeze:{rows:4}}),loads.toSheet("Cargas",{widths:[14,53,18,18,15,15]}),checks.toSheet("Estabilidad",{widths:[30,16,16,19,18,22,20,22]}),steel.toSheet("Armado",{widths:[30,20,18,20,20,16,16,17]}),memo.toSheet("Memoria",{widths:[38,42,38],charts,tabColor:"56856A"})];
}
export function exportAbutment(i:AbutmentInput,r:AbutmentResult){downloadXlsx(buildXlsx(buildSheets(i,r)),"PreBeam-Estribo.xlsx");}