import { connectionNote, checkStatus, editionOf, referenceNote, fracIn, type BearingResult } from "./engine";

export interface MemStep {
  title: string;
  clause: string;
  eq: string;
  sub: string;
  res: string;
}
export interface MemSection {
  title: string;
  steps: MemStep[];
}

const n = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : v === Infinity ? "∞" : "—");

/** Memoria paso a paso: ecuación, sustitución y resultado de cada verificación */
export function buildMemoria(r: BearingResult): MemSection[] {
  const { inp, geom, loads, movement: mv, rotation: ro, strain, combined: cb, stab, reinf, anchor, G } = r;
  const fixed = inp.fixity === "fixed";
  const A = r.method === "A";
  const sections: MemSection[] = [{
    title: "Resultado · "+r.status,
    steps:[{title:"Controles principales y complementarios",clause:"PreBeam",
      eq:"Ambos grupos condicionan el resultado global y el diseño automático.",
      sub:"Principales · "+r.primaryStatus,res:"Complementarios · "+r.supplementalStatus},
      {title:"Alcance del cálculo",clause:"PreBeam · método "+r.method,
      eq:referenceNote,sub:"Edición declarada · "+editionOf(inp),
      res:"Elastómero · "+r.parts.elastomer+" / Placas · "+r.parts.plates+" / Anclaje · "+r.parts.anchor}]
  }];

  sections.push({
    title: "1 · Datos del apoyo y del elastómero",
    steps: [
      { title: "Módulo de cortante", clause: A ? "14.7.6.2" : "14.7.5.2", eq: inp.G>0?"Gmin = G(1 − tol) · Gmax = G(1 + tol)":"Extremos del intervalo por dureza Shore A", sub: G.source, res: `Gmin = ${n(G.min,5)} ksi · Gmax = ${n(G.max,5)} ksi` },
      { title: "Factor de forma de la capa más gruesa", clause: "14.7.5.1", eq: "S = L·W / [2·hmax·(L + W)]", sub: `S = ${n(inp.L, 2)}·${n(inp.W, 2)} / [2·${n(geom.hmax)}·(${n(inp.L, 2)} + ${n(inp.W, 2)})]`, res: `S = ${n(geom.S, 2)}` },
      { title: "Espesores", clause: "14.7.5.1", eq: "hrt = n·hri + 2·hre · H = hrt + (n+1)·hs", sub: `hrt = ${inp.nInt}·${n(inp.hri)} + 2·${n(inp.hre)} · H = ${n(geom.hrt)} + ${geom.nShims}·${n(inp.hs, 4)}`, res: `hrt = ${n(geom.hrt)} in · H = ${n(geom.H)} in (${fracIn(geom.H)})` },
      { title: "Capas para los controles complementarios", clause: "PreBeam · giro", eq: "n = capas internas + ½ por cada cubierta > ½·hri", sub: `hre = ${n(inp.hre)} ${inp.hre > 0.5 * inp.hri ? ">" : "≤"} ½·hri = ${n(0.5 * inp.hri)}`, res: `n = ${n(geom.nEff, 1)}` },
    ],
  });

  sections.push({
    title: "2 · Cargas de servicio por apoyo",
    steps: [
      { title: "Carga total y esfuerzos medios", clause: "3.4.1 · Servicio I", eq: "σs = (PDC + PDW + PLL)/A · σL = PLL/A", sub: `σs = (${n(inp.PDC, 2)} + ${n(inp.PDW, 2)} + ${n(inp.PLL, 2)}) / ${n(geom.A, 1)}`, res: `PTL = ${n(loads.PTL, 2)} kip · σs = ${n(loads.sTL)} ksi · σL = ${n(loads.sL)} ksi` },
      { title:"Carga viva para deformaciones",clause:"PreBeam · servicio",eq:"PTL axial = PD + PLL axial",
        sub:"PD = "+n(loads.PD)+" kip · PLL axial = "+n(strain.liveForTotal)+" kip"+(A && inp.PLLnoIM>0?" sin IM":" con IM"),
        res:"Total axial = "+n(loads.PD+strain.liveForTotal)+" kip · Para juntas se usa PLL con IM = "+n(inp.PLL)+" kip" },
      { title: "Carga permanente mínima", clause: "PreBeam · fricción", eq: "Pmin = PDC (o valor ingresado)", sub: `Pmin = ${n(loads.Pmin, 2)} kip`, res: `σmin = ${n(loads.sMin)} ksi` },
      { title: "Reacción última (informativo)", clause: "Tabla 3.4.1-1", eq: "Pu = γDC·PDC + γDW·PDW + γLL·PLL", sub: `Pu = ${inp.gDC}·${n(inp.PDC, 2)} + ${inp.gDW}·${n(inp.PDW, 2)} + ${inp.gLL}·${n(inp.PLL, 2)}`, res: `Pu = ${n(loads.Pu, 2)} kip` },
    ],
  });

  sections.push({
    title: "3 · Movimientos y rotaciones",
    steps: [
      { title: "Movimiento térmico y por fluencia/retracción", clause: "3.12.2 · 14.7", eq: "Δcontr = α·Lexp·(Tset − Tmin) + εcs·Lexp · Δexp = α·Lexp·(Tmax − Tset)", sub: `Δcontr = ${n(mv.dTempContr)} + ${n(mv.dCS)} · Δexp = ${n(mv.dTempExp)}`, res: `Δo = ${n(mv.dO)} in · gobierna ${mv.governs}` },
      { title: "Deformación de diseño por cortante", clause: "Tabla 3.4.1-1", eq: fixed?"Δs = √(Δextra² + Δtransv²) · restricción ideal":"Δs = √((ΔL + Δbr)² + ΔW²)", sub: fixed?`Dilatación libre informativa · Δextra = ${n(inp.dExtra)} in · Δtransv = ${n(inp.dTrans)} in`:`ΔL = ${inp.gTU}·${n(mv.dO)}·${inp.subFactor} + ${n(inp.dExtra)} = ${n(mv.dLong)} in · Δbr = ${n(mv.dBr)} in · ΔW = ${n(inp.dTrans)} in`, res: `Δs = ${n(mv.dS)} in` },
      { title: "Fuerza por movimiento sin frenado", clause: "14.6.3.1", eq: "H = Gmax·A·Δres/hrt", sub: `H = ${n(G.max)}·${n(geom.A, 1)}·${n(mv.dRes)}/${n(geom.hrt)}`, res: `H = ${n(mv.H, 2)} kip · k = ${n(mv.k, 1)} kip/in` },
      { title: "Rotaciones de diseño", clause: "C14.4.2", eq: "θ = |θpermanente| + θtolerancia + pendiente adversa + |θviva|", sub: `θpermanente (x, z) = (${n(inp.thPerm,5)}, ${n(inp.thPermZ,5)}) · θx,st = ${n(ro.thxSt, 5)} · i = ${n(ro.slope,5)} rad solo en x · θx,cy = ${n(ro.thxCy, 5)} · θz,st = ${n(ro.thzSt, 5)} · θz,cy = ${n(ro.thzCy, 5)}`, res: `θx = ${n(ro.thx, 5)} rad · θz = ${n(ro.thz, 5)} rad` },
    ],
  });

  const checks: MemStep[] = [], extra: MemStep[] = [];
  const bySig = (id: string) => r.checks.find((c) => c.id === id);
  if(!A){
    const material=bySig("B-material");
    if(material)checks.push({title:material.label,clause:material.clause,eq:material.expr,sub:material.note??"",res:checkStatus(material)});
    for(const axis of r.axes){
      const a=bySig("B-axial-"+axis.axis)!, c=bySig("B-gamma-"+axis.axis)!;
      checks.push({title:"Coeficientes · "+axis.axis,clause:"WSDOT 10.5",
        eq:"λ = S √(3 Gmin/K) ; Da = máx(da1, da2 + da3 r) ; Dr = mín(0.5, (1.552 − 0.627 λ)/(2.233 + 0.156 λ + r))",
        sub:"K = 450 ksi · λ = "+n(axis.lambda,5)+" · r = "+(axis.axis==="L"?"L/W = "+n(inp.L/inp.W):"W/L = "+n(inp.W/inp.L))+" · n + η = "+axis.n,
        res:"Da = "+n(axis.Da,5)+" · Dr = "+n(axis.Dr,5)});
      checks.push({title:a.label,clause:a.clause,eq:a.expr,
        sub:n(axis.Da,5)+" × "+n(loads.sD,5)+" / ("+n(G.min,5)+" × "+n(geom.S,5)+")",
        res:"γa,st = "+n(axis.gaSt,5)+" · "+checkStatus(a)});
      checks.push({title:c.label,clause:c.clause,eq:"γ = Σ γst + 1.75 Σ γcy ; γa = Da σ/(Gmin S) ; γr = Dr (b/hri)² θ/(n + η) ; γs = Δ/hrt",
        sub:"("+[axis.gaSt,axis.grSt,axis.gsSt].map(v=>n(v,5)).join(" + ")+") + 1.75 × ("+[axis.gaCy,axis.grCy,axis.gsCy].map(v=>n(v,5)).join(" + ")+")",
        res:"γ = "+n(axis.total,5)+" · límite 5.0 · "+checkStatus(c)});
    }
  }
  const sg = bySig(A ? "A-sigma" : "B-sigma");
  if (sg) (sg.supplemental?extra:checks).push({ title: "Esfuerzo de compresión", clause: sg.clause, eq: sg.expr, sub: `σs = ${n(sg.demand)} ksi ; límite = ${n(sg.capacity)} ksi`, res: `D/C = ${n(sg.dc, 2)} · ${sg.ok ? "CUMPLE" : "NO CUMPLE"}` });
  if (!A) {
    const sl = bySig("B-sigmaL");
    if (sl) extra.push({ title: "Esfuerzo por carga viva", clause: sl.clause, eq: sl.expr, sub: `σL = ${n(sl.demand)} ksi ; límite = ${n(sl.capacity)} ksi`, res: `D/C = ${n(sl.dc, 2)} · ${sl.ok ? "CUMPLE" : "NO CUMPLE"}` });
    const axial=bySig("B-axial-static")!;
    extra.push({title:axial.label,clause:axial.clause,eq:axial.expr,
      sub:"γa,st = 1.4 × "+n(loads.sD)+" / ("+n(G.min)+" × "+n(geom.S)+")",
      res:n(cb.gaSt)+" · "+checkStatus(axial)});
    extra.push({
      title: "Envolvente combinada de ambos ejes", clause: "PreBeam · coeficientes fijos",
      eq: "γ = γa,st + γr,st + γs,st + 1.75(γa,cy + γr,cy + γs,cy) ≤ 5.0 ; γa = 1.4·σ/(Gmin·S) ; γr = 0.5[(L/hri)²θx + (W/hri)²θz]/n ; γs = Δ/hrt",
      sub: `γ = (${n(cb.gaSt)} + ${n(cb.grSt)} + ${n(cb.gsSt)}) + 1.75·(${n(cb.gaCy)} + ${n(cb.grCy)} + ${n(cb.gsCy)})`,
      res: `γ = ${n(cb.total, 2)} ${cb.total<=5?"≤":">"} 5.0 · ${cb.total <= 5 ? "CUMPLE" : "NO CUMPLE"}`,
    });
  } else {
    for(const c of r.checks.filter(c=>["A-applic","A-guide","A-axis"].includes(c.id))){
      checks.push({title:c.label,clause:c.clause,eq:c.expr,sub:c.note??"",
        res:n(c.demand,5)+" frente a "+n(c.capacity,5)+" "+c.unit+" · "+checkStatus(c)});
    }
  }
  const sh = bySig(A ? "A-shear" : "B-shear");
  if (sh) checks.push({ title: "Deformación por cortante", clause: sh.clause, eq: "hrt ≥ 2·Δs", sub: `hrt = ${n(geom.hrt)} in ; 2Δs = ${n(sh.demand)} in`, res: `D/C = ${n(sh.dc, 2)} · ${sh.ok ? "CUMPLE" : "NO CUMPLE"}` });
  const permanent=bySig(r.method+"-uplift-static");
  if(permanent) extra.push({title:permanent.label,clause:permanent.clause,eq:permanent.expr,
    sub:"σ requerida = "+n(permanent.demand)+" ksi · σD = "+n(permanent.capacity)+" ksi",
    res:"D/C = "+n(permanent.dc,2)+" · "+checkStatus(permanent)});
  const up = bySig(A ? "A-uplift" : "B-uplift");
  if (up) extra.push({ title: up.label, clause: up.clause, eq: up.expr, sub: `σs,req = ${n(up.demand)} ksi ; σs = ${n(up.capacity)} ksi`, res: `D/C = ${n(up.dc, 2)} · ${up.ok ? "CUMPLE" : "NO CUMPLE"}` });
  const eg = bySig("B-edge");
  if (eg) extra.push({ title: "Esfuerzo en bordes (fijo)", clause: eg.clause, eq: eg.expr, sub: `σs = ${n(eg.demand)} ksi ; límite = ${n(eg.capacity)} ksi`, res: `D/C = ${n(eg.dc, 2)} · ${eg.ok ? "CUMPLE" : "NO CUMPLE"}` });
  if (A) {
    const st = bySig("A-stab");
    if (st) checks.push({ title: "Estabilidad", clause: st.clause, eq: st.expr, sub: `H = ${n(st.demand)} in ; límite = ${n(st.capacity)} in`, res: `D/C = ${n(st.dc, 2)} · ${st.ok ? "CUMPLE" : "NO CUMPLE"}` });
  } else {
    checks.push({ title: "Estabilidad", clause: "14.7.5.3.4 · WSDOT 2024", eq: "A = 1.92(hrt/L)/√(1+2L/W) ; B = 2.67/[(S+2)(1+L/4W)] ; 2A ≤ B ó " + (fixed ? "σs ≤ GS/(A−B)" : "σs ≤ GS/(2A−B)"), sub: `L' = ${n(stab.Lp, 2)} ; W' = ${n(stab.Wp, 2)} ; A = ${n(stab.A)} ; B = ${n(stab.B)}`, res: stab.stable ? `ESTABLE (${stab.mode})` : `σs = ${n(loads.sTL)} ${loads.sTL<=stab.limit?"≤":">"} ${n(stab.limit)} ksi · ${loads.sTL <= stab.limit ? "CUMPLE" : "NO CUMPLE"}` });
  }
  sections.push({title:"4 · Verificaciones del método "+r.method, steps:checks});
  sections.push({title:"4.1 · Controles complementarios",steps:extra});

  sections.push({
    title: "5 · Refuerzo, servicio y anclaje",
    steps: [
      { title: "Placas de acero", clause: bySig("hs-svc")!.clause, eq: "hs ≥ k·3·hri·σs/Fy ; hs ≥ k·2·hri·σL/ΔFTH ; hs ≥ 0.0625", sub: `k = ${reinf.factor===1?"1 (maciza)":"2 / "+n(inp.plateNetRatio!,4)+" = "+n(reinf.factor,4)} · ΔFTH = 24 ksi · servicio ${n(reinf.hsSvc, 4)} · fatiga ${n(reinf.hsFat, 4)} · mín. 0.0625`, res: `hs,req = ${n(reinf.hsReq, 4)} ${reinf.hsProv>=reinf.hsReq?"≤":">"} hs = ${n(reinf.hsProv, 4)} in · ${reinf.hsProv >= reinf.hsReq ? "CUMPLE" : "NO CUMPLE"}` },
      {title:"Deformación axial",clause:"PreBeam · modelo o curva",eq:"Ec = 3 Gmin (1 + 2κS²) ; Eeff = 1/(1/Ec + 1/K) ; ε = f σ/Eeff",
        sub:"Capa interna · Ec = "+n(strain.Ec)+" ksi · Eeff = "+n(strain.Eeff)+" ksi · f = "+n(inp.epsFactor),
        res:"Cada dato de curva sustituye la estimación de su propia capa y carga."},
      ...([["Permanente",strain.epsD,strain.epsDcover,inp.epsD,inp.epsDcover,strain.dDL],
         ["Viva con IM",strain.epsLL,strain.epsLLcover,inp.epsLL,inp.epsLLcover,strain.dLL],
         ["Total instantánea",strain.epsTL,strain.epsTLcover,inp.epsTL,inp.epsTLcover,strain.dTL]] as const)
        .map(([label,ei,ec,ci,cc,delta])=>({title:"Acortamiento · "+label,clause:"Servicio",eq:"δ = nint εi hri + 2 εc hre",
          sub:inp.nInt+" × "+n(ei,6)+(ci?" (curva)":" (modelo)")+" × "+n(inp.hri)+" + 2 × "+n(ec,6)+(cc?" (curva)":" (modelo)")+" × "+n(inp.hre),
          res:"δ = "+n(delta,5)+" in"})),
      {title:"Asentamiento permanente a largo plazo",clause:"PreBeam · estimación",eq:"δlt = δD + δfluencia",
        sub:n(strain.dDL,5)+" + "+n(strain.dCreep,5)+" in",res:"δlt = "+n(strain.dLongTerm,5)+" in"},
      ...(r.restraint?[{title:"Restricción por giro sin placas exteriores adheridas",clause:"14.7.5.4 · WSDOT 10.7",
        eq:"EB = 6 Gmax S² ; εa = (σD + 1.75 σL)/EB ; R = (θst + 1.75 θcy) S/(3 n εa)",
        sub:"EB = "+n(r.restraint.E)+" ksi · n = "+r.restraint.n+" · θ ponderada = "+n(r.restraint.theta,6)+" rad · εa = "+n(r.restraint.eps,6),
        res:"R combinado = "+n(r.restraint.combined,5)+" · R permanente adicional = "+n(r.restraint.permanent,5)+" · "+(r.restraint.required?"Se requiere restricción":"Ambos menores que 1")}]:[]),
      {title:"Compresión disponible y fricción",clause:"Servicio · C14.8.3.1",
        eq:"N = máx(0, Pmin − P↑) ; FR = μ N",
        sub:"Pmin = "+n(loads.Pmin)+(inp.Pmin>0?" kip (dato)":" kip (PDC)")+" · P↑ = "+n(anchor.uplift)+" kip · μ = "+anchor.mu,
        res:"N = "+n(anchor.normal)+" kip · FR = "+n(anchor.slipLimit)+" kip · "+anchor.slipStatus+(anchor.normal===0?" · No cumple por pérdida de contacto":"")},
      {title:"Fuerza horizontal de servicio",clause:"PreBeam · envolvente",
        eq:"HL = k ΔL + Hbr ; HW = k |ΔW| ; Hs = máx(√(HL² + HW²), Hs externa)",
        sub:"HL = "+n(mv.k)+" × "+n(mv.dLong)+" + "+n(inp.Hbr)+" = "+n(anchor.Hlong)+" kip · HW = "+n(anchor.Htrans)+" kip · Hs externa = "+n(inp.Hservice??0)+" kip",
        res:"Hs = "+n(anchor.Hslip)+" kip · Hs / FR = "+(anchor.slipRatio===null?"sin fricción disponible":n(anchor.slipRatio))+" · "+anchor.reason},
      ...(anchor.required?[{
        title:"Pernos a corte directo",clause:"6.13.2.12 · referencia",
        eq:"Ab = π d² / 4 ; Rn = 0.48 Ab Fub ; Rgrupo = n φ kg Rn",
        sub:anchor.grade+" · "+(inp.threadsInShear?"rosca incluida":"rosca excluida, sin incremento")+" · d = "+inp.anchorDia+" in · Ab = "+n(anchor.Ab,5)+" in² · Fub = "+(anchor.Fub===null?"sin asignar":anchor.Fub+" ksi"),
        res:"Rn = "+(anchor.Rn===null?"pendiente":n(anchor.Rn)+" kip por perno")+" · kg = "+anchor.efficiency+" · cantidad = "+anchor.nProv},
        ...r.checks.filter(c=>c.scope==="anchorage").map(c=>{
          const v=c.id==="anchor"?anchor.strength:anchor.event!;
          return {title:c.label,clause:"Demanda factorizada",eq:"Hu ≤ Rgrupo",
            sub:(v.load>0?"Hu = "+n(v.load)+" kip":"Falta la demanda de diseño")+" · φ = "+(v.factor||"pendiente")+" · Rgrupo = "+(v.capacity===null?"pendiente":n(v.capacity)+" kip"),
            res:checkStatus(c)+" · "+[v.issue,anchor.missingBolts?"Faltan pernos o diámetro":"",v.capacity!==null && v.load>0?"D/C = "+n(c.dc,4):""].filter(Boolean).join(" · ")};
        }),
        {title:"Alcance de la conexión",clause:"Revisión externa",eq:connectionNote,
          sub:anchor.event?"Evento extremo según la demanda indicada.":"Evento extremo sin evaluar.",
          res:"Pernos mínimos por corte · "+(anchor.nReq??"pendiente")+" · "+r.parts.anchor}
      ]:[]),
    ],
  });
  for(const c of r.checks.filter(c=>c.group==="Servicio" && c.id!=="friction" && c.id!=="contact")){
    sections[sections.length-1].steps.push({title:c.label,clause:c.clause,eq:c.expr,
      sub:n(c.demand,5)+" / "+n(c.capacity,5)+" "+c.unit+" · "+(c.estimated?"estimación":"dato de curva"),
      res:"D/C = "+n(c.dc,3)+" · "+checkStatus(c)});
  }
  return sections;
}

/** CSV con entradas, resultados y verificaciones */
export function bearingCsv(r: BearingResult): string {
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows: (string | number)[][] = [
    ["PreBeam · Apoyo elastomérico AASHTO LRFD"], ["Proyecto", r.inp.project], ["Elemento", r.inp.element], ["Calculó", r.inp.author], ["Método", r.method], ["Edición declarada",editionOf(r.inp)], ["Alcance",referenceNote], ["Estado global",r.status], ["Elastómero",r.parts.elastomer], ["Placas",r.parts.plates], ["Anclaje",r.parts.anchor],
    ["Controles principales",r.primaryStatus],["Controles complementarios",r.supplementalStatus],
    ["G mínimo (ksi)",r.G.min],["G máximo (ksi)",r.G.max],["PLL axial (kip)",r.strain.liveForTotal],
    ["δ permanente (in)",r.strain.dDL],["δ a largo plazo (in)",r.strain.dLongTerm],["δ viva (in)",r.strain.dLL],["δ total (in)",r.strain.dTL],
    ...r.axes.map(a=>["Deformación combinada · "+a.axis,a.total,"Da",a.Da,"Dr",a.Dr,"n + η",a.n]),
    ["Pmin permanente (kip)",r.loads.Pmin],["Ascendente (kip)",r.anchor.uplift],["N (kip)",r.anchor.normal],
    ["μ",r.anchor.mu],["Fricción (kip)",r.anchor.slipLimit],["Fricción en servicio",r.anchor.slipStatus],
    ["HL (kip)",r.anchor.Hlong],["HW (kip)",r.anchor.Htrans],["Hs externa (kip)",r.inp.Hservice??0],["Hs (kip)",r.anchor.Hslip],
    ["Hext resistencia (kip)",r.inp.Hext||"Sin dato"],["φ resistencia",r.anchor.phi],["kg",r.anchor.efficiency],
    ["Evento extremo (kip)",r.anchor.event?.load??"Sin evaluar"],["φ evento",r.anchor.event?.factor||"—"],
    ["Diámetro (in)",r.inp.anchorDia],["Pernos provistos",r.anchor.nProv],["Rosca en corte",r.inp.threadsInShear?"Sí":"No"],["Acero",r.anchor.grade],["Rn por perno (kip)",r.anchor.Rn??"Sin asignar"],["Pernos por corte",r.anchor.nReq??"Pendiente"],
    ["Conexión completa",connectionNote],["Pendientes de anclaje",r.anchor.issues||"—"],
    ["Relación neta de la lámina",r.inp.plateNetRatio??1],["Factor de placa",r.reinf.factor],["Motivo del anclaje",r.anchor.reason],
    ...(r.restraint?[["Restricción por giro · combinado",n(r.restraint.combined,6)],["Restricción por giro · permanente",n(r.restraint.permanent,6)],["Restricción por giro",r.restraint.required?"Requerida":"No requerida"]]:[]),
    ["Apoyo", r.geom.label], ["hrt (in)", r.geom.hrt.toFixed(4)], ["S", r.geom.S.toFixed(3)], ["σs (ksi)", r.loads.sTL.toFixed(4)], ["Δs (in)", r.movement.dS.toFixed(4)], ["H (kip)", r.movement.H.toFixed(3)],
    [], ["ID", "Grupo", "Artículo", "Verificación", "Demanda", "Capacidad", "Unidad", "D/C", "Estado","Origen","Observación"],
    ...r.checks.map((c) => [c.id, c.supplemental?"Complementarios":c.group, c.clause, c.label, c.pending&&!c.demand?"Falta Hext":c.demand.toFixed(4), c.unavailable?"—":isFinite(c.capacity) ? c.capacity.toFixed(4) : "∞", c.unit, c.unavailable||(c.pending&&!c.demand)?"—":isFinite(c.dc) ? c.dc.toFixed(3) : "∞",checkStatus(c),c.estimated?"Estimación":"",c.note??""]),
  ];
  return rows.map((row) => row.map(q).join(",")).join("\n");
}
