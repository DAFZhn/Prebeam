import { dateLong, num, SheetBuilder, yesNo } from "../../lib/excelCommon";
import type { Cell, Sheet } from "../../lib/xlsx";
import { connectionNote, horizontalDefaults, checkStatus, editionOf, referenceNote, type BearingInputs, type BearingResult } from "./engine";
import type { DesignOutcome } from "./design";
import { buildMemoria } from "./memoria";

const inputs: [string, [keyof BearingInputs, string, string?][]][] = [
  ["Identificación y condiciones", [
    ["project","Proyecto"],
    ["element","Elemento"],
    ["author","Calculó"],
    ["edition","Edición contractual declarada"],
    ["method","Método AASHTO"],
    ["fixity","Condición de apoyo"],
    ["deckJoints","Juntas de tablero"],
  ]],
  ["Reacciones y factores", [
    ["PDC","Carga permanente estructural","kip"],
    ["PDW","Carga permanente adicional","kip"],
    ["PLL","Carga viva con incremento dinámico","kip"],
    ["PLLnoIM","Carga viva sin incremento dinámico","kip"],
    ["Pmin","Permanente mínima antes del levantamiento (0 usa PDC)","kip"],
    ["upliftService","Reacción ascendente de servicio","kip"],
    ["friction","Coeficiente de fricción μ"],
    ["Hservice","Envolvente externa de servicio","kip"],
    ["gDC","Factor de carga DC"],
    ["gDW","Factor de carga DW"],
    ["gLL","Factor de carga LL"],
  ]],
  ["Propiedades del elastómero", [
    ["hardness","Dureza","Shore A"],
    ["G","Módulo de cortante nominal","ksi"],
    ["Gtol","Tolerancia del módulo","%"],
    ["epsFactor","Factor de no linealidad axial"],
    ["epsD","ε permanente · interna","in/in"],
    ["epsDcover","ε permanente · cubierta","in/in"],
    ["epsTL","ε total · interna","in/in"],
    ["epsTLcover","ε total · cubierta","in/in"],
    ["epsLL","ε viva con IM · interna","in/in"],
    ["epsLLcover","ε viva con IM · cubierta","in/in"],
  ]],
  ["Dimensiones y refuerzo", [
    ["L","Longitud paralela a la viga","in"],
    ["W","Ancho transversal","in"],
    ["hri","Espesor de capa interna","in"],
    ["nInt","Número de capas internas"],
    ["hre","Espesor de cubierta","in"],
    ["hs","Espesor de placa de acero","in"],
    ["Fy","Fluencia del acero","ksi"],
    ["plateNetRatio","Ancho neto / bruto de la lámina"],
    ["creditCoversA","Crédito de cubiertas en S²/n · A"],
    ["nearlySquareA","Planta casi cuadrada · A"],
    ["Lmax","Longitud disponible","in"],
    ["Wmax","Ancho disponible","in"],
  ]],
  ["Movimientos y temperatura", [
    ["Lexp","Longitud de dilatación","ft"],
    ["alpha","Coeficiente de expansión térmica","10⁻⁶/°F"],
    ["Tmax","Temperatura máxima","°F"],
    ["Tmin","Temperatura mínima","°F"],
    ["Tset","Temperatura de instalación","°F"],
    ["epsCS","Acortamiento por fluencia y retracción","in/in"],
    ["dExtra","Movimiento constructivo adicional","in"],
    ["subFactor","Factor de flexibilidad de la subestructura"],
    ["dTrans","Movimiento transversal","in"],
    ["Hbr","Fuerza de frenado","kip"],
    ["gTU","Factor de movimiento térmico"],
  ]],
  ["Rotaciones y asiento", [
    ["thPerm","Rotación permanente transversal","rad"],
    ["thLL","Rotación transversal por carga viva","rad"],
    ["thTol","Tolerancia transversal","rad"],
    ["slopePct","Pendiente del asiento","%"],
    ["bevel","Placa biselada"],
    ["thPermZ","Rotación permanente longitudinal","rad"],
    ["thLLZ","Rotación longitudinal por carga viva","rad"],
    ["thTolZ","Tolerancia longitudinal","rad"],
  ]],
  ["Anclaje", [
    ["Hext","Resistencia · Hext factorizada","kip"],
    ["anchorPhi","φ de resistencia"],
    ["anchorEfficiency","Reparto entre pernos kg"],
    ["Hextreme","Evento extremo · fuerza factorizada","kip"],
    ["extremePhi","φ de evento extremo"],
    ["anchorGrade","Grado del anclaje"],
    ["anchorDia","Diámetro de anclaje","in"],
    ["anchorQty","Cantidad de anclajes"],
    ["threadsInShear","Rosca en el plano de corte"],
  ]],
];

function quantity(value: number): Cell {
  if (!Number.isFinite(value)) return {v:value===Infinity?"∞":"—",s:"textC"};
  if (value!==0 && Math.abs(value)<0.001) return {v:value,s:"text"};
  return num(value,Number.isInteger(value)?"int":"n4");
}

export function buildBearingSheets(res:BearingResult, design:DesignOutcome|null):Sheet[] {
  const {inp}=res;
  const subtitle=[inp.project,inp.element,"Método "+res.method].filter(Boolean).join(" · ");
  function sheet(cols:number,title:string) {
    const b=new SheetBuilder(cols);
    b.title("PreBeam · "+title);
    b.muted(subtitle);
    b.blank();
    return b;
  }
  const summary=sheet(4,"Apoyos elastoméricos");
  summary.band("Proyecto");
  summary.kv("Proyecto",inp.project || "—");
  summary.kv("Elemento",inp.element || "—");
  summary.kv("Calculó",inp.author || "—");
  summary.kv("Fecha de exportación",dateLong());
  summary.kv("Norma","AASHTO LRFD §14.7");
  summary.band("Estado del diseño");
  const statusCell=(v:string):Cell=>({v,s:v==="No cumple"?"fail":v==="Dentro de límites"?"ok":"info"});
  summary.kv("Resultado global",statusCell(res.status));
  summary.kv("Controles principales",statusCell(res.primaryStatus));
  summary.kv("Complementarios",statusCell(res.supplementalStatus));
  summary.kv("Elastómero",statusCell(res.parts.elastomer));
  summary.kv("Placas de acero",statusCell(res.parts.plates));
  summary.kv("Anclaje al corte",statusCell(res.parts.anchor));
  summary.kv("Edición declarada",editionOf(inp));
  summary.note(referenceNote);
  summary.kv("Factor de placa",quantity(res.reinf.factor));
  if(res.restraint){
    summary.kv("Restricción por giro",res.restraint.required?"Requerida":"No requerida");
    summary.kv("Giro · índice combinado",quantity(res.restraint.combined));
    summary.kv("Giro · índice permanente",quantity(res.restraint.permanent));
  }
  const a=res.anchor;
  summary.band("Fricción y restricción horizontal");
  summary.kv("Fuerza de servicio",quantity(a.Hslip),"kip");
  summary.kv("Compresión neta",quantity(a.normal),"kip");
  summary.kv("Fricción disponible",quantity(a.slipLimit),"kip",a.slipStatus);
  summary.note("Restricción · "+a.reason);
  if(a.required){
    summary.kv("Hext de resistencia",inp.Hext?quantity(inp.Hext):"Falta Hext","kip");
    summary.kv("Evento extremo",a.event?quantity(a.event.load):"Sin evaluar","kip");
    summary.kv("Pernos mínimos por corte",a.nReq??"Pendiente");
    summary.note(connectionNote);
  }
  summary.kv("Verificación gobernante",res.governing?.label || "—");
  summary.kv("Relación demanda / capacidad",quantity(res.util));
  summary.band("Resultados generales");
  summary.head("Parámetro","Valor","Unidad","Descripción");
  summary.kv("Dimensiones",res.geom.label,"","Longitud × ancho × altura");
  summary.kv("Carga total de servicio",num(res.loads.PTL),"kip");
  summary.kv("Esfuerzo de compresión",num(res.loads.sTL,"n3"),"ksi");
  summary.kv("Movimiento de diseño",num(res.movement.dS,"n3"),"in");
  summary.kv("Fuerza por movimiento sin frenado",num(res.movement.H),"kip");
  summary.kv("G mínimo",quantity(res.G.min),"ksi");
  summary.kv("G máximo",quantity(res.G.max),"ksi");
  summary.kv("PLL para compresión inicial",quantity(res.strain.liveForTotal),"kip",inp.method==="A"&&inp.PLLnoIM>0?"Sin IM":"Con IM");
  summary.kv("Acortamiento inicial permanente",quantity(res.strain.dDL),"in");
  summary.kv("Acortamiento a largo plazo",quantity(res.strain.dLongTerm),"in");
  summary.kv("Acortamiento por carga viva",quantity(res.strain.dLL),"in");
  for(const a of res.axes)summary.kv("Deformación combinada · "+a.axis,quantity(a.total),"in/in","n + η = "+a.n);
  for(const warning of res.warnings)summary.note(warning);
  const data=sheet(3,"Datos de entrada");
  data.head("Parámetro","Valor","Unidad");
  for(const [group,fields] of inputs){
    data.band(group);
    for(const [key,label,unit] of fields){
      const v=inp[key]??horizontalDefaults[key as keyof typeof horizontalDefaults]??(key==="plateNetRatio"?1:key==="creditCoversA"||key==="nearlySquareA"?false:undefined);
      const display=key==="Gtol"&&inp.G===0?"No aplica":(["epsD","epsDcover","epsTL","epsTLcover","epsLL","epsLLcover"].includes(key)&&!v)?"Modelo":typeof v==="number"?quantity(v):typeof v==="boolean"?yesNo(v):key==="fixity"?(v==="fixed"?"Fijo":"Móvil"):v || "—";
      data.add([{v:label,s:"label"},display,{v:unit || "—",s:"textC"}]);
    }
  }
  const checks=sheet(8,"Verificaciones del apoyo");
  checks.head("Grupo","Verificación","Referencia","Demanda","Capacidad","Unidad","D/C","Estado");
  for(const c of res.checks){
    checks.add([{v:c.supplemental?"Complementarios":c.group,s:"label"},{v:c.label+(c.estimated?" · estimada":""),s:"wrap"},c.clause,c.pending&&!c.demand?"Falta Hext":quantity(c.demand),c.unavailable?"—":quantity(c.capacity),c.unit || "—",c.unavailable||(c.pending&&!c.demand)?"—":numFiniteRatio(c.dc),
      statusCell(checkStatus(c))]);
    checks.heights[checks.next-1]=30;
  }
  const memory=sheet(2,"Memoria de cálculo");
  for(const section of buildMemoria(res)){
    memory.band(section.title);
    for(const step of section.steps){
      memory.head(step.title,step.clause);
      const scope=step.title==="Alcance del cálculo";
      for(const [label,value] of [[scope?"Criterio":"Ecuación",step.eq],[scope?"Referencia":"Sustitución",step.sub],["Resultado",step.res]]){
        const row=memory.add([{v:label,s:"label"},{v:value,s:"wrap"}]);
        memory.heights[row]=20*Math.max(1,Math.ceil(value.length/80));
      }
    }
  }
  const candidates=sheet(8,"Diseño automático");
  for(const m of design?.messages??[])candidates.note(m);
  candidates.head("Método","L (in)","W (in)","H (in)","Capas internas","hri (in)","hs (in)","D/C");
  for(const c of design?.candidates || [])candidates.add([c.method,num(c.L),num(c.W),num(c.H,"n3"),num(c.nInt,"int"),num(c.hri,"n3"),num(c.hs,"n4"),numFiniteRatio(c.util)]);
  if(!design?.candidates.length)candidates.note(design?"Sin candidatos que cumplan las condiciones.":"Ejecuta el diseño automático para incluir los candidatos en esta hoja.");
  return [
    summary.toSheet("Resumen",{widths:[38,52,13,48]}),
    data.toSheet("Datos de entrada",{widths:[50,43,18],freeze:{rows:4}}),
    checks.toSheet("Verificaciones",{widths:[18,55,30,16,16,12,14,26],freeze:{rows:4},autoFilter:"A4:H"+(checks.next-1)}),
    memory.toSheet("Memoria",{widths:[44,100],freeze:{rows:2}}),
    candidates.toSheet("Diseño",{widths:[18,16,16,16,19,16,16,14],freeze:{rows:4}})
  ];
}

function numFiniteRatio(value:number):Cell {
  return Number.isFinite(value)?num(value,"n3"):quantity(value);
}
