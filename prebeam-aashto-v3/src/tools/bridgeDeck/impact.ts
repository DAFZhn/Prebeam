import {readCell, type Values} from "./model";

export const scope = "Contrasta la tabla TL y los factores con la edición contractual y la jurisdicción del proyecto. El cálculo estático no acredita MASH.";
export const external = "Momentos y cortantes externos. Actualiza las acciones si cambian la geometría, los materiales o las cargas.";

export function impactReview(id:4|5, values:Values) {
  const wall=id===4;
  const cell=(r:number)=>readCell(id,"E"+r,values);
  const show=(r:number,unit="")=>{
    const v=cell(r);
    return typeof v==="number"?String(Number(v.toFixed(3)))+unit:String(v);
  };
  const pair=(a:number,b:number,units:string)=>show(a)+" / "+show(b," "+units);
  const status=show(wall?229:301);
  const checks=wall?[
    ["Interior · Lc y Rw con desarrollo",show(181," ft")+" · "+show(183," kip")],
    ["Extremo o junta · Lc y Rw con desarrollo",show(226," ft")+" · "+show(227," kip")],
    ["Rw mínima / Ft",pair(228,106,"kip")],
    ["Altura de la barrera",show(231)],
  ]:[
    ["Separación L / longitud Lt",pair(28,169,"ft")],
    ["Mp · travesaños",Number(cell(291))>0?show(291," kip·ft"):"Pendiente"],
    ["Pp · poste",Number(cell(292))>0?show(292," kip"):"Pendiente"],
    ...(typeof cell(299)==="number"?[["R mínima / Ft",pair(299,166,"kip")],["Vanos del modo crítico",show(300)]]:[])
  ];
  const connection=wall?[
    ["Espesor local / peralte útil",pair(31,201,"in")],
    [Number(cell(264))>0?"Proyección medida / ldh":"Proyección estimada / ldh",pair(165,163,"in")],
    ["Cola recta / mínimo",cell(265)?pair(265,188,"in"):"Falta medir · mínimo "+show(188," in")],
    ["Gancho de 90°",show(273)],
    ["As / Avf mínimo",pair(151,150,"in²/ft")],
    ["Dovelas",show(152)],
    ["Tu interior / extremo",pair(209,289,"kip/ft")],
    ["φVn de interfaz",show(272," kip/ft")],
    ["Interior · Vu resultante",show(276," kip/ft")+" · "+show(278)],
    ["Extremo · Vu resultante",show(277," kip/ft")+" · "+show(279)]
  ]:[
    ["Tracción de la franja",show(347," kip/ft")],
    ...([[342,340,344,"Cortante","kip"],[343,339,345,"Momento","kip·ft"],[351,341,346,"Punzonamiento","kip"]] as const)
      .map(([a,b,s,name,u])=>[name+" · demanda / capacidad",show(a," "+u)+" / "+(cell(b)?show(b," "+u):"—")+" · "+show(s)])
  ];
  const note=wall
    ?"Para T se toma la mayor demanda antes y después del ajuste por desarrollo. Se usa Lc + 2H en interior y Lc + H en extremo. Vu combina T y FL por reparto ortogonal. Verifica la flexión longitudinal, la continuidad, el radio del gancho y el confinamiento."
    :"Se comparan seis modos con vanos uniformes y Lt ≤ L. La base usa Pp y la reacción longitudinal simultánea a igual altura. Revisa la interacción del grupo de anclajes, la rotura del concreto y la flexión longitudinal. Los estribos conservan 40 ksi.";
  const off=wall?0:70;
  const cases=(wall?[
    ["1 · Horizontal interior",280,282,284],["1 · Horizontal extremo",281,283,285],
    ["2 · Vertical",259,255,261],["3 · Resistencia I",260,257,262]
  ] as const:[
    ["1 · Horizontal",348,349,350],["2 · Vertical",329,325,331],["3 · Resistencia I",330,327,332]
  ] as const).map(([label,m,r,s])=>[label,show(m),show(r),show(s)]);
  const factors=[
    ["Evento extremo II · γDC / DW / CT",[235,236,237]],
    ["Resistencia I · γDC / DW / LL + IM",[238,239,240]],
    ["φ flexión EE II / flexión RI / tracción EE II",[241,242,243]]
  ] as const;
  const f=wall?106:166;
  const detail=[
    ["Ft / FL / Fv",[f,f+1,f+2].map(r=>show(r)).join(" / ")+" kip"],
    ["Lt / Lv",pair(f+3,f+4,"ft")],
    ...factors.map(([label,rows])=>[label,rows.map(r=>show(r+off)).join(" / ")]),
    ["As superior propuesta",show(253+off," in²/ft")],
    ["Interacción preliminar","φMn × máx(0, 1 − Tu / φPn)"],
  ];
  return {status,checks,connection,note,cases,detail,level:show(wall?105:165)};
}
