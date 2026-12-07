import { fracIn, type BearingResult } from "./engine";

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
  const sections: MemSection[] = [];

  sections.push({
    title: "1 · Datos del apoyo y del elastómero",
    steps: [
      { title: "Módulo de cortante", clause: A ? "14.7.6.2" : "14.7.5.2", eq: "Gmin = G(1 − tol) · Gmax = G(1 + tol)", sub: G.source, res: `Gmin = ${n(G.min)} ksi · Gmax = ${n(G.max)} ksi` },
      { title: "Factor de forma de la capa más gruesa", clause: "14.7.5.1", eq: "S = L·W / [2·hmax·(L + W)]", sub: `S = ${n(inp.L, 2)}·${n(inp.W, 2)} / [2·${n(geom.hmax)}·(${n(inp.L, 2)} + ${n(inp.W, 2)})]`, res: `S = ${n(geom.S, 2)}` },
      { title: "Espesores", clause: "14.7.5.1", eq: "hrt = n·hri + 2·hre · H = hrt + (n+1)·hs", sub: `hrt = ${inp.nInt}·${n(inp.hri)} + 2·${n(inp.hre)} · H = ${n(geom.hrt)} + ${geom.nShims}·${n(inp.hs, 4)}`, res: `hrt = ${n(geom.hrt)} in · H = ${n(geom.H)} in (${fracIn(geom.H)})` },
      { title: "Capas efectivas para rotación", clause: "14.7.5.3.5", eq: "n = capas internas + ½ por cada cubierta > ½·hri", sub: `hre = ${n(inp.hre)} ${inp.hre > 0.5 * inp.hri ? ">" : "≤"} ½·hri = ${n(0.5 * inp.hri)}`, res: `n = ${n(geom.nEff, 1)}` },
    ],
  });

  sections.push({
    title: "2 · Cargas de servicio por apoyo",
    steps: [
      { title: "Carga total y esfuerzos medios", clause: "3.4.1 · Servicio I", eq: "σs = (PDC + PDW + PLL)/A · σL = PLL/A", sub: `σs = (${n(inp.PDC, 2)} + ${n(inp.PDW, 2)} + ${n(inp.PLL, 2)}) / ${n(geom.A, 1)}`, res: `PTL = ${n(loads.PTL, 2)} kip · σs = ${n(loads.sTL)} ksi · σL = ${n(loads.sL)} ksi` },
      { title: "Carga permanente mínima", clause: "14.7.x.4", eq: "Pmin = PDC (o valor ingresado)", sub: `Pmin = ${n(loads.Pmin, 2)} kip`, res: `σmin = ${n(loads.sMin)} ksi` },
      { title: "Reacción última (informativo)", clause: "Tabla 3.4.1-1", eq: "Pu = γDC·PDC + γDW·PDW + γLL·PLL", sub: `Pu = ${inp.gDC}·${n(inp.PDC, 2)} + ${inp.gDW}·${n(inp.PDW, 2)} + ${inp.gLL}·${n(inp.PLL, 2)}`, res: `Pu = ${n(loads.Pu, 2)} kip` },
    ],
  });

  sections.push({
    title: "3 · Movimientos y rotaciones",
    steps: [
      { title: "Movimiento térmico y por fluencia/retracción", clause: "3.12.2 · 14.7.5.3.4", eq: "Δcontr = α·Lexp·(Tset − Tmin) + εcs·Lexp · Δexp = α·Lexp·(Tmax − Tset)", sub: `Δcontr = ${n(mv.dTempContr)} + ${n(mv.dCS)} · Δexp = ${n(mv.dTempExp)}`, res: `Δo = ${n(mv.dO)} in · gobierna ${mv.governs}` },
      { title: "Deformación de diseño por cortante", clause: "Tabla 3.4.1-1", eq: "Δs = γTU·Δo·fsub + Δextra → resultante con Δtransv + Δfrenado", sub: `Δs = ${inp.gTU}·${n(mv.dO)}·${inp.subFactor} + ${n(inp.dExtra)} = ${n(mv.dLong)} · resultante ${n(mv.dRes)} + frenado ${n(mv.dBr)}`, res: `Δs = ${n(mv.dS)} in` },
      { title: "Fuerza horizontal transmitida", clause: "14.6.3.1", eq: "H = Gmax·A·Δres/hrt", sub: `H = ${n(G.max)}·${n(geom.A, 1)}·${n(mv.dRes)}/${n(geom.hrt)}`, res: `H = ${n(mv.H, 2)} kip · k = ${n(mv.k, 1)} kip/in` },
      { title: "Rotaciones de diseño", clause: "C14.4.2", eq: "θ = θpermanente + θtolerancia (+ pendiente) + θcarga viva", sub: `θx,st = ${n(ro.thxSt, 5)} · θx,cy = ${n(ro.thxCy, 5)} · θz,st = ${n(ro.thzSt, 5)} · θz,cy = ${n(ro.thzCy, 5)}`, res: `θx = ${n(ro.thx, 5)} rad · θz = ${n(ro.thz, 5)} rad` },
    ],
  });

  const checks: MemStep[] = [];
  const bySig = (id: string) => r.checks.find((c) => c.id === id);
  const sg = bySig(A ? "A-sigma" : "B-sigma");
  if (sg) checks.push({ title: "Esfuerzo de compresión", clause: sg.clause, eq: sg.expr, sub: `σs = ${n(sg.demand)} ksi ; límite = ${n(sg.capacity)} ksi`, res: `D/C = ${n(sg.dc, 2)} · ${sg.ok ? "CUMPLE" : "NO CUMPLE"}` });
  if (!A) {
    const sl = bySig("B-sigmaL");
    if (sl) checks.push({ title: "Esfuerzo por carga viva", clause: sl.clause, eq: sl.expr, sub: `σL = ${n(sl.demand)} ksi ; límite = ${n(sl.capacity)} ksi`, res: `D/C = ${n(sl.dc, 2)} · ${sl.ok ? "CUMPLE" : "NO CUMPLE"}` });
    checks.push({
      title: "Deformación por cortante combinada", clause: "14.7.5.3.3",
      eq: "γ = γa,st + γr,st + γs,st + 1.75(γa,cy + γr,cy + γs,cy) ≤ 5.0 ; γa = Da·σ/(G·S) ; γr = Dr[(L/hri)²θx + (W/hri)²θz]/n ; γs = Δ/hrt",
      sub: `γ = (${n(cb.gaSt)} + ${n(cb.grSt)} + ${n(cb.gsSt)}) + 1.75·(${n(cb.gaCy)} + ${n(cb.grCy)} + ${n(cb.gsCy)})`,
      res: `γ = ${n(cb.total, 2)} ≤ 5.0 · ${cb.total <= 5.0001 ? "CUMPLE" : "NO CUMPLE"}`,
    });
  } else {
    const ap = bySig("A-applic");
    if (ap) checks.push({ title: "Aplicabilidad del Método A", clause: ap.clause, eq: ap.expr, sub: `S²/n = ${n(ap.demand, 2)}`, res: ap.ok ? "CUMPLE" : "NO CUMPLE: use Método B" });
  }
  const sh = bySig(A ? "A-shear" : "B-shear");
  if (sh) checks.push({ title: "Deformación por cortante", clause: sh.clause, eq: "hrt ≥ 2·Δs", sub: `hrt = ${n(geom.hrt)} in ; 2Δs = ${n(sh.demand)} in`, res: `D/C = ${n(sh.dc, 2)} · ${sh.ok ? "CUMPLE" : "NO CUMPLE"}` });
  const up = bySig(A ? "A-uplift" : "B-uplift");
  if (up) checks.push({ title: "Levantamiento por rotación", clause: up.clause, eq: up.expr, sub: `σs,req = ${n(up.demand)} ksi ; σs = ${n(up.capacity)} ksi`, res: `D/C = ${n(up.dc, 2)} · ${up.ok ? "CUMPLE" : "NO CUMPLE"}` });
  const eg = bySig("B-edge");
  if (eg) checks.push({ title: "Esfuerzo en bordes (fijo)", clause: eg.clause, eq: eg.expr, sub: `σs = ${n(eg.demand)} ksi ; límite = ${n(eg.capacity)} ksi`, res: `D/C = ${n(eg.dc, 2)} · ${eg.ok ? "CUMPLE" : "NO CUMPLE"}` });
  if (A) {
    const st = bySig("A-stab");
    if (st) checks.push({ title: "Estabilidad", clause: st.clause, eq: st.expr, sub: `H = ${n(st.demand)} in ; límite = ${n(st.capacity)} in`, res: `D/C = ${n(st.dc, 2)} · ${st.ok ? "CUMPLE" : "NO CUMPLE"}` });
  } else {
    checks.push({ title: "Estabilidad", clause: "14.7.5.3.6", eq: "A = 1.92(hrt/L)/√(1+2L/W) ; B = 2.67/[(S+2)(1+L/4W)] ; 2A ≤ B ó " + (fixed ? "σs ≤ GS/(A−B)" : "σs ≤ GS/(2A−B)"), sub: `L' = ${n(stab.Lp, 2)} ; W' = ${n(stab.Wp, 2)} ; A = ${n(stab.A)} ; B = ${n(stab.B)}`, res: stab.stable ? `ESTABLE (${stab.mode})` : `σs = ${n(loads.sTL)} ≤ ${n(stab.limit)} ksi · ${loads.sTL <= stab.limit ? "CUMPLE" : "NO CUMPLE"}` });
  }
  sections.push({ title: `4 · Verificaciones del Método ${r.method}`, steps: checks });

  sections.push({
    title: "5 · Refuerzo, servicio y anclaje",
    steps: [
      { title: "Placas de acero", clause: "14.7.5.3.7", eq: "hs ≥ 3·hmax·σs/Fy ; hs ≥ 2.0·hmax·σL/ΔFTH ; hs ≥ 0.0625", sub: `servicio ${n(reinf.hsSvc, 4)} · fatiga ${n(reinf.hsFat, 4)} · mín. 0.0625`, res: `hs,req = ${n(reinf.hsReq, 4)} ≤ hs = ${n(reinf.hsProv, 4)} in · ${reinf.hsProv >= reinf.hsReq - 1e-9 ? "CUMPLE" : "NO CUMPLE"}` },
      { title: "Deformación axial (referencia)", clause: "14.7.5.3.3 / C14.7.5.3.3", eq: "Ec = 3G(1+2κS²) ; Eeff = 1/(1/Ec + 1/K) ; ε = f·σ/Eeff ; δ = Σ εi·hri", sub: `Ec = ${n(strain.Ec, 1)} · Eeff = ${n(strain.Eeff, 1)} ksi · ε(TL) = ${n(strain.epsTL, 4)} · ε(LL) = ${n(strain.epsLL, 4)}`, res: `δTL = ${n(strain.dTL)} in · δLL = ${n(strain.dLL)} in · fluencia ≈ ${n(strain.dCreep)} in${strain.estimated ? " (estimada)" : ""}` },
      { title: "Deslizamiento y anclaje", clause: "14.7.6.4 / 14.7.5.4 / 14.8.3", eq: "asegurar si H + Hbr > 0.2·Pmin o si el apoyo es fijo ; n ≥ Hd/(φ·Rn)", sub: `H + Hbr = ${n(anchor.Hslip, 2)} kip ; 0.2·Pmin = ${n(anchor.slipLimit, 2)} kip ; Hd = ${n(anchor.Hd, 2)} kip`, res: anchor.required ? `ANCLAJE REQUERIDO (${anchor.reason}) · φRn = ${n(anchor.phiRn1, 2)} kip c/u · requeridos ${anchor.nReq}, provistos ${anchor.nProv}` : "No requiere anclaje: el apoyo se mantiene por fricción" },
    ],
  });
  return sections;
}

/** CSV con entradas, resultados y verificaciones */
export function bearingCsv(r: BearingResult): string {
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows: (string | number)[][] = [
    ["PreBeam · Apoyo elastomérico AASHTO LRFD"], ["Proyecto", r.inp.project], ["Elemento", r.inp.element], ["Calculó", r.inp.author], ["Método", r.method],
    ["Apoyo", r.geom.label], ["hrt (in)", r.geom.hrt.toFixed(4)], ["S", r.geom.S.toFixed(3)], ["σs (ksi)", r.loads.sTL.toFixed(4)], ["Δs (in)", r.movement.dS.toFixed(4)], ["H (kip)", r.movement.H.toFixed(3)],
    [], ["ID", "Grupo", "Artículo", "Verificación", "Demanda", "Capacidad", "Unidad", "D/C", "Estado"],
    ...r.checks.map((c) => [c.id, c.group, c.clause, c.label, c.demand.toFixed(4), isFinite(c.capacity) ? c.capacity.toFixed(4) : "∞", c.unit, isFinite(c.dc) ? c.dc.toFixed(3) : "∞", c.ok ? "Cumple" : "No cumple"]),
  ];
  return rows.map((row) => row.map(q).join(",")).join("\n");
}
