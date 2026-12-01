/**
 * Verificaciones complementarias de la viga de puente AASHTO LRFD.
 * Incorpora las operaciones de la hoja de Excel «viga AASHTO LRFD» que el motor principal no resolvía:
 *  · propiedades de la sección a partir de sus dimensiones (polígono del gráfico de la hoja)
 *  · pérdidas de presfuerzo por componentes: SH, ES, CRc y CRs
 *  · número de torones requerido (Servicio III)
 *  · contraflecha y deflexiones a corto y largo plazo (multiplicadores PCI)
 *  · cortante de interfaz losa–viga (cohesión y fricción)
 *  · carga peatonal, rango de esfuerzo en los torones por fatiga, esfuerzos en el extremo y desadherencia
 *  · cantidades de concreto y torón
 * No modifica ningún resultado del motor principal: solo lee su resultado.
 * Unidades: kip, ft, in, ksi.
 */
import { liveAt, type AashtoResult, type IfaceCode, type IfaceSurface } from "./engine";

const EP = 28500; // ksi

/* ------------------------------------------------------------------ */
/*  Geometría de la sección (polígono de la hoja de Excel)             */
/* ------------------------------------------------------------------ */

export interface GirderDims { h: number; bt: number; bb: number; bw: number; hb: number; hp: number; gB: number; gT: number }
export interface GeomPiece { name: string; area: number; Io: number; y: number }
export interface GirderGeometry {
  ok: boolean; errors: string[];
  /** semicontorno derecho de abajo hacia arriba: x medido desde el eje, y desde la fibra inferior */
  half: [number, number][];
  A: number; I: number; yb: number; yt: number; webStraight: number; pieces: GeomPiece[];
}

/** Sección I / bulbo-T con chaflanes: ala inferior, chaflán, alma, chaflán, ala superior (A1…A5 de la hoja) */
export function girderGeometry(d: GirderDims): GirderGeometry {
  const errors: string[] = [];
  const { h, bt, bb, bw, hb, hp, gB, gT } = d;
  const webStraight = h - hb - gB - gT - hp;
  if (!(h > 0 && bt > 0 && bb > 0 && bw > 0)) errors.push("Ingrese h, bt, bb y bw mayores que cero.");
  if (hb < 0 || hp < 0 || gB < 0 || gT < 0) errors.push("Los espesores de ala y chaflán no pueden ser negativos.");
  if (bt < bw || bb < bw) errors.push("Las alas deben ser más anchas que el alma.");
  if (h > 0 && webStraight < -1e-9) errors.push("La suma de hb + chaflán inferior + chaflán superior + hp supera la altura h.");
  const empty: GirderGeometry = { ok: false, errors, half: [], A: 0, I: 0, yb: 0, yt: 0, webStraight, pieces: [] };
  if (errors.length) return empty;
  const hw = h - hb - hp;
  const pieces: GeomPiece[] = [
    { name: "A1 · ala superior", area: bt * hp, Io: (bt * hp ** 3) / 12, y: h - hp / 2 },
    { name: "A2 · chaflanes superiores", area: ((bt - bw) / 2) * gT, Io: (((bt - bw) / 2) * gT ** 3) / 36 * 2, y: h - hp - gT / 3 },
    { name: "A3 · ala inferior", area: bb * hb, Io: (bb * hb ** 3) / 12, y: hb / 2 },
    { name: "A4 · chaflanes inferiores", area: ((bb - bw) / 2) * gB, Io: (((bb - bw) / 2) * gB ** 3) / 36 * 2, y: hb + gB / 3 },
    { name: "A5 · alma", area: bw * hw, Io: (bw * hw ** 3) / 12, y: hb + hw / 2 },
  ];
  const A = pieces.reduce((s, p) => s + p.area, 0);
  if (!(A > 0)) return { ...empty, errors: ["El área de la sección es cero."] };
  const yb = pieces.reduce((s, p) => s + p.area * p.y, 0) / A;
  const I = pieces.reduce((s, p) => s + p.Io + p.area * (p.y - yb) ** 2, 0);
  const half: [number, number][] = [[bb / 2, 0], [bb / 2, hb], [bw / 2, hb + gB], [bw / 2, h - hp - gT], [bt / 2, h - hp], [bt / 2, h]];
  return { ok: true, errors, half, A, I, yb, yt: h - yb, webStraight, pieces };
}

/* ------------------------------------------------------------------ */
/*  Pérdidas de presfuerzo por componentes                             */
/* ------------------------------------------------------------------ */

export interface LossInput {
  Aps: number; fpj: number; fpu: number; Eci: number; Ag: number; Ig: number; Ic: number;
  /** excentricidad de los torones a la mitad de luz y distancia ybc − ȳps (in) */
  e: number; ec: number;
  /** momentos a mitad de luz (kip·in): peso de la viga, losa + diafragma, y cargas sobreimpuestas */
  Mg: number; Mslab: number; Msi: number;
  RH: number; relax: "aashto" | "pci";
}
export interface LossResult {
  Pi0: number; fcir: number; fcds: number;
  SH: number; ES: number; CRc: number; CRsAashto: number; CRsPci: number; CRs: number;
  total: number; fpiCalc: number; fpeCalc: number; pctT: number; pctTot: number;
}
export function estimateLosses(p: LossInput): LossResult {
  const Pi0 = p.Aps * p.fpj;
  const fcir = Pi0 / p.Ag + (Pi0 * p.e * p.e) / p.Ig - (p.Mg * p.e) / p.Ig;
  const ES = Math.max(0, (EP / p.Eci) * fcir);
  const SH = (17000 - 150 * p.RH) / 1000;
  const fcds = (p.Mslab * p.e) / p.Ig + (p.Msi * p.ec) / p.Ic;
  const CRc = Math.max(0, 12 * fcir - 7 * fcds);
  const CRsAashto = Math.max(0, 0.3 * (20 - 0.4 * ES - 0.2 * (SH + CRc)));
  const CRsPci = Math.max(0, (5 - 0.04 * (SH + CRc + ES)) * 0.66);
  const CRs = p.relax === "pci" ? CRsPci : CRsAashto;
  const total = SH + ES + CRc + CRs;
  return { Pi0, fcir, fcds, SH, ES, CRc, CRsAashto, CRsPci, CRs, total, fpiCalc: p.fpj - ES, fpeCalc: p.fpj - total, pctT: p.fpj > 0 ? ES / p.fpj : 0, pctTot: p.fpj > 0 ? total / p.fpj : 0 };
}

/* ------------------------------------------------------------------ */
/*  Contraflecha y deflexiones                                         */
/* ------------------------------------------------------------------ */

/** multiplicadores a largo plazo (PCI): peso propio, contraflecha, losa y cargas sobreimpuestas; y factores de montaje */
export const LONG_TERM = { pp: 2.4, camber: 2.2, slab: 2.3, si: 3.0 };
export const ERECTION = { camber: 1.8, pp: 1.85 };

export interface CamberInput {
  L: number; Pi: number; ec: number; ee: number; a: number; Eci: number; Ec: number; Ig: number; Ic: number;
  wGirder: number; wSlab: number; wSuper: number; Pdia: number;
}
export interface CamberResult {
  CI: number; DPP: number; erection: number; DL: number; DSI: number; afterConstruction: number;
  ltPP: number; ltCamber: number; ltSlab: number; ltSI: number; longTerm: number;
}
/** Positivo hacia arriba. Torones harpeados: δ = Pi/(Eci·I)·[ec·L²/8 − (ec − ee)·a²/6] */
export function camberDeflections(p: CamberInput): CamberResult {
  const Lin = p.L * 12;
  const CI = (p.Pi / (p.Eci * p.Ig)) * ((p.ec * Lin * Lin) / 8 - ((p.ec - p.ee) * p.a * p.a) / 6);
  const DPP = (-5 * (p.wGirder / 12) * Lin ** 4) / (384 * p.Eci * p.Ig);
  const erection = ERECTION.camber * CI + ERECTION.pp * DPP;
  const DL = (-5 * (p.wSlab / 12) * Lin ** 4) / (384 * p.Ec * p.Ig) - (p.Pdia * Lin ** 3) / (48 * p.Ec * p.Ig);
  const DSI = (-5 * (p.wSuper / 12) * Lin ** 4) / (384 * p.Ec * p.Ic);
  const ltPP = LONG_TERM.pp * DPP, ltCamber = LONG_TERM.camber * CI, ltSlab = LONG_TERM.slab * DL, ltSI = LONG_TERM.si * DSI;
  return { CI, DPP, erection, DL, DSI, afterConstruction: erection + DL + DSI, ltPP, ltCamber, ltSlab, ltSI, longTerm: ltPP + ltCamber + ltSlab + ltSI };
}

/* ------------------------------------------------------------------ */
/*  Cortante de interfaz losa–viga                                     */
/* ------------------------------------------------------------------ */

export interface IfaceCoef { c: number; mu: number; K1: number; K2: number; label: string }
/** Tabla de cohesión y fricción (AASHTO LRFD §5.7.4.4 actual y §5.8.4.2 de la edición de 1998 usada por la hoja) */
export function ifaceCoefs(surface: IfaceSurface, code: IfaceCode): IfaceCoef {
  const cur: Record<IfaceSurface, IfaceCoef> = {
    rough: { c: 0.28, mu: 1.0, K1: 0.3, K2: 1.8, label: "Losa colada sobre viga limpia, rugosidad intencional de 1/4 in" },
    mono: { c: 0.4, mu: 1.4, K1: 0.25, K2: 1.5, label: "Concreto de peso normal colado monolíticamente" },
    smooth: { c: 0.075, mu: 0.6, K1: 0.2, K2: 0.8, label: "Superficie limpia sin rugosidad intencional" },
    steel: { c: 0.025, mu: 0.7, K1: 0.2, K2: 0.8, label: "Concreto sobre acero estructural" },
  };
  const old: Record<IfaceSurface, IfaceCoef> = {
    rough: { c: 0.7 / 6.9, mu: 1.0, K1: 0.2, K2: 0.8, label: "Superficie limpia, rugosidad intencional de 6 mm (hoja, LRFD-98)" },
    mono: { c: 1.0 / 6.9, mu: 1.4, K1: 0.2, K2: 0.8, label: "Concreto colado monolíticamente (hoja, LRFD-98)" },
    smooth: { c: 0.52 / 6.9, mu: 0.6, K1: 0.2, K2: 0.8, label: "Superficie limpia sin rugosidad (hoja, LRFD-98)" },
    steel: { c: 0.17 / 6.9, mu: 0.7, K1: 0.2, K2: 0.8, label: "Concreto sobre acero estructural (hoja, LRFD-98)" },
  };
  return (code === "lrfd98" ? old : cur)[surface];
}

export interface InterfaceInput {
  Vu1: number; dv: number; bv: number; fc: number; fy: number; phi: number; AvProv: number; s: number; coef: IfaceCoef;
}
export interface InterfaceResult {
  Vui: number; VnReq: number; Acv: number; fcUsed: number; AvfReq: number; AvfProv: number; AvfMin: number; AvfExtra: number;
  VnProv: number; VnMaxK1: number; VnMaxK2: number; VnLimit: number; legsExtra: number; status: "ok" | "extra" | "fail";
  coef: IfaceCoef; Vu1: number; dv: number;
}
export function interfaceShear(p: InterfaceInput): InterfaceResult {
  const Acv = p.bv; // in²/in
  const Vui = p.dv > 0 ? p.Vu1 / p.dv : 0;
  const VnReq = p.phi > 0 ? Vui / p.phi : 0;
  const { c, mu, K1, K2 } = p.coef;
  const AvfReq = p.fy > 0 && mu > 0 ? Math.max(0, (VnReq - c * Acv) / (mu * p.fy)) : 0;
  const AvfProv = p.s > 0 ? p.AvProv / p.s : 0;
  const AvfMin = p.fy > 0 ? (0.05 * Acv) / p.fy : 0;
  const AvfNeeded = Math.max(AvfReq, AvfMin);
  const extra = Math.max(0, AvfNeeded - AvfProv);
  const VnProv = c * Acv + mu * AvfProv * p.fy;
  const VnMaxK1 = K1 * p.fc * Acv, VnMaxK2 = K2 * Acv;
  const VnLimit = Math.min(VnMaxK1, VnMaxK2);
  const status = VnReq > VnLimit + 1e-9 ? "fail" : extra > 1e-9 ? "extra" : "ok";
  return { Vui, VnReq, Acv, fcUsed: p.fc, AvfReq, AvfProv, AvfMin, AvfExtra: extra * 12, VnProv, VnMaxK1, VnMaxK2, VnLimit, legsExtra: Math.ceil((extra * 12) / 0.2 - 1e-9), status, coef: p.coef, Vu1: p.Vu1, dv: p.dv };
}

/* ------------------------------------------------------------------ */
/*  Resultado conjunto                                                 */
/* ------------------------------------------------------------------ */

export type CheckState = "ok" | "warn" | "fail" | "na";
export interface ExtraCheck { id: string; label: string; state: CheckState; note: string }

export interface PedRow { x: number; Mp: number; MuTot: number; phiMn: number; dc: number }
export interface DebondRow { x: number; Pmax: number; nBondedMax: number; nDebond: number; ftop: number; fbot: number }
export interface StressStage { name: string; /** [y desde la fibra inferior (in), σ (ksi)] — compresión positiva */ pts: [number, number][] }

export interface Extras {
  geom: GirderGeometry; geomMatch: { A: number; I: number; yb: number } | null;
  losses: LossResult; lossInput: LossInput; assumedT: number; assumedTot: number;
  strands: { precompReq: number; precompProv: number; PeReq: number; nReq: number; nProv: number; fbLoad: number; ok: boolean; area1: number };
  camber: CamberResult & { Pi: number; ec: number; ee: number; a: number };
  iface: InterfaceResult;
  ped: { active: boolean; wp: number; rows: PedRow[]; MpMid: number; MuTotMid: number; phiMnMid: number; dcMax: number; botTotal: number; topTotal: number; botOk: boolean; topOk: boolean; ok: boolean };
  fat: { Mfat: number; dF: number; dFfac: number; limit: number; ok: boolean; netBot: number; crackLimit: number; cracked: boolean; straightOnly: boolean };
  ends: { ftop: number; fbot: number; topOk: boolean; botOk: boolean; ok: boolean; c: number; T: number; AsReq: number; fs: number; rows: DebondRow[]; maxDebond: number; area1: number; nTot: number };
  cde: { c: number; de: number; ratio: number; ok: boolean };
  qty: { Vgirder: number; VgirderM3: number; Vslab: number; weight: number; strandLen: number; strandLenPerM: number; stirrups: number };
  stress: { stages: StressStage[]; H: number; h: number; ybc: number; limits: { tens: number; comp: number } };
  checks: ExtraCheck[]; failCount: number; warnCount: number;
}

const finite = (v: number, d = 0) => (isFinite(v) ? v : d);

export function computeExtras(res: AashtoResult): Extras {
  const { inp, mat, sec, loads, limits } = res;
  const L = inp.L, half = L / 2;
  const mid = res.dense[res.dense.length - 1];
  const end0 = res.dense[0];
  const gdf = res.kind === "int" ? res.df.int : res.df.ext;
  const nTot = Math.max(0, inp.sQty) + Math.max(0, inp.hQty);
  const area1 = nTot > 0 ? mat.Aps / nTot : 0;
  const ec = inp.yb - mid.ybs, ee = inp.yb - end0.ybs;
  const ybcMinus = sec.ybc - mid.ybs;

  /* ---- geometría ---- */
  const geom = girderGeometry({ h: inp.h, bt: inp.bt, bb: inp.bb, bw: inp.bw, hb: inp.hb, hp: inp.hp, gB: inp.gB, gT: inp.gT });
  const geomMatch = geom.ok ? { A: geom.A, I: geom.I, yb: geom.yb } : null;

  /* ---- pérdidas ---- */
  const lossInput: LossInput = {
    Aps: mat.Aps, fpj: inp.fpj, fpu: inp.fpu, Eci: mat.Eci, Ag: inp.Ag, Ig: inp.Ig, Ic: sec.Ic, e: ec, ec: ybcMinus,
    Mg: mid.MDC1 * 12, Mslab: mid.MDC2 * 12, Msi: (mid.MDC3 + mid.MDW) * 12, RH: inp.rh, relax: inp.relax,
  };
  const losses = estimateLosses(lossInput);

  /* ---- número de torones requerido (Servicio III, tracción límite) ---- */
  const kb = 1 / inp.Ag + ec / sec.Sb;
  const botIII = mid.stress.botIII;
  const PeReq = kb > 0 ? mat.Pe + (-limits.tensIII - botIII) / kb : mat.Pe;
  const fpe = mat.fpe;
  const nReq = area1 > 0 && fpe > 0 ? Math.max(0, Math.ceil(PeReq / (area1 * fpe) - 1e-9)) : 0;
  const strands = {
    precompReq: kb > 0 ? PeReq * kb : 0, precompProv: mat.Pe * kb, PeReq, nReq, nProv: nTot,
    fbLoad: -botIII, ok: nTot >= nReq, area1,
  };

  /* ---- contraflecha ---- */
  const a = inp.hQty > 0 ? Math.min(inp.hHp * L, half) * 12 : 0;
  const camber = {
    ...camberDeflections({ L, Pi: mat.Pi, ec, ee: inp.hQty > 0 ? ee : ec, a, Eci: mat.Eci, Ec: mat.Eg, Ig: inp.Ig, Ic: sec.Ic, wGirder: loads.wGirder, wSlab: loads.wSlab + loads.wHaunch, wSuper: loads.wBarrier + loads.wDW, Pdia: loads.Pdia }),
    Pi: mat.Pi, ec, ee, a,
  };

  /* ---- cortante de interfaz ---- */
  const rc = res.dense.find((r) => r.isCritical) ?? res.dense[0];
  const VDC3 = loads.wBarrier * Math.max(0, half - rc.xe);
  const Vu1 = inp.eta * (inp.gDC * VDC3 + inp.gDW * rc.VDW + inp.gLL * rc.VLL);
  const iface = interfaceShear({
    Vu1, dv: rc.shear.dv, bv: inp.bvInt > 0 ? inp.bvInt : inp.bt, fc: Math.min(inp.fc, inp.fcDeck), fy: inp.fyv, phi: inp.phiV,
    AvProv: rc.shear.Av, s: rc.shear.sReal > 0 ? rc.shear.sReal : 0, coef: ifaceCoefs(inp.ifaceSurface, inp.ifaceCode),
  });

  /* ---- carga peatonal ---- */
  const wp = (inp.pedP / 1000) * inp.pedW;
  const pedActive = wp > 0;
  const pedRows: PedRow[] = res.rows.map((r) => {
    const Mp = (wp * r.x * (L - r.x)) / 2;
    const MuTot = r.Mu + inp.eta * inp.gLL * Mp;
    return { x: r.x, Mp, MuTot, phiMn: r.phiMn, dc: r.phiMn > 0 ? MuTot / r.phiMn : 0 };
  });
  const MpMid = (wp * L * L) / 8;
  const botTotal = mid.stress.botIII - (inp.gLLs3 * MpMid * 12 * sec.ybc) / sec.Ic;
  const topTotal = mid.stress.topTot + (MpMid * 12 * (inp.h - sec.ybc)) / sec.Ic;
  const botOk = limits.tensIII > 0 ? botTotal >= -limits.tensIII - 1e-6 : botTotal >= -1e-6;
  const topOk = topTotal <= limits.compTot + 1e-6;
  const dcMax = pedActive ? Math.max(...pedRows.map((r) => r.dc)) : 0;
  const ped = { active: pedActive, wp, rows: pedRows, MpMid, MuTotMid: pedRows[pedRows.length - 1]?.MuTot ?? 0, phiMnMid: mid.phiMn, dcMax, botTotal, topTotal, botOk, topOk, ok: !pedActive || (dcMax <= 1.0001 && botOk && topOk) };

  /* ---- fatiga: rango de esfuerzo en los torones ---- */
  const Mfat = gdf.fat * 1.15 * liveAt(L, half).Mfat;
  const dF = (EP / mat.Eg) * ((Mfat * 12 * ybcMinus) / sec.Ic);
  const straightOnly = inp.hQty <= 0;
  const limitF = straightOnly ? 18 : 10;
  const Mnc = (mid.MDC1 + mid.MDC2) * 12, Mperm = (mid.MDC3 + mid.MDW) * 12;
  const kt = 1 / inp.Ag + ec / sec.Sb;
  const botPerm = mat.Pe * kt - Mnc / sec.Sb - (Mperm * sec.ybc) / sec.Ic;
  const netBot = botPerm - (inp.gFat * Mfat * 12 * sec.ybc) / sec.Ic;
  const crackLimit = 0.095 * Math.sqrt(inp.fc);
  const fat = { Mfat, dF, dFfac: inp.gFat * dF, limit: limitF, ok: inp.gFat * dF <= limitF + 1e-9, netBot, crackLimit, cracked: -netBot > crackLimit, straightOnly };

  /* ---- extremo: esfuerzos sin reducción por longitud de transferencia y desadherencia ---- */
  const Pi = mat.Pi;
  const ftopE = Pi / inp.Ag - (Pi * ee) / sec.St;
  const fbotE = Pi / inp.Ag + (Pi * ee) / sec.Sb;
  const topOkE = ftopE >= -limits.relTens - 1e-9, botOkE = fbotE <= limits.relComp + 1e-9;
  const cT = ftopE < 0 && fbotE + -ftopE > 0 ? (inp.h * -ftopE) / (-ftopE + fbotE) : 0;
  const T = ftopE < 0 ? 0.5 * -ftopE * cT * inp.bt : 0;
  const fs = Math.min(30, 0.5 * inp.fyL);
  const AsReq = T > 0 && fs > 0 ? T / fs : 0;
  const debRows: DebondRow[] = res.rows.map((r) => {
    const e = inp.yb - r.ybs;
    const Mg = r.MDC1 * 12;
    const kTop = 1 / inp.Ag - e / sec.St;
    const kBot = 1 / inp.Ag + e / sec.Sb;
    const pTop = kTop < 0 ? (limits.relTens + Mg / sec.St) / -kTop : Infinity;
    const pBot = kBot > 0 ? (limits.relComp + Mg / sec.Sb) / kBot : Infinity;
    const Pmax = Math.min(pTop, pBot);
    const perStrand = mat.fpi * area1;
    const nMax = perStrand > 0 && isFinite(Pmax) ? Math.max(0, Math.min(nTot, Math.floor(Pmax / perStrand + 1e-9))) : nTot;
    return { x: r.x, Pmax, nBondedMax: nMax, nDebond: nTot - nMax, ftop: Pi * kTop + Mg / sec.St, fbot: Pi * kBot - Mg / sec.Sb };
  });
  const maxDebond = Math.max(0, ...debRows.map((r) => r.nDebond));
  const ends = { ftop: ftopE, fbot: fbotE, topOk: topOkE, botOk: botOkE, ok: topOkE && botOkE, c: cT, T, AsReq, fs, rows: debRows, maxDebond, area1, nTot };

  /* ---- c / de ---- */
  const ds = res.H - inp.ys;
  const Tt = mat.Aps * mid.fps + inp.As * inp.fyL;
  const de = Tt > 0 ? (mat.Aps * mid.fps * mid.dp + inp.As * inp.fyL * ds) / Tt : mid.dp;
  const cde = { c: mid.c, de, ratio: de > 0 ? mid.c / de : 0, ok: de > 0 && mid.c / de <= 0.42 };

  /* ---- cantidades ---- */
  const Vgirder = (inp.Ag / 144) * L;
  const qty = {
    Vgirder, VgirderM3: Vgirder * 0.0283168, Vslab: ((inp.ts / 12) * loads.slabTrib * L), weight: loads.wGirder * L,
    strandLen: nTot * L, strandLenPerM: L > 0 ? (nTot * L) / (L * 0.3048) : 0, stirrups: res.stirrupsTotal,
  };

  /* ---- diagramas de esfuerzos a mitad de luz (compresión positiva) ---- */
  const H = res.H, h = inp.h;
  const Pe = mat.Pe, Pi_ = mat.Pi, yb = inp.yb, Ig = inp.Ig, Ic = sec.Ic, ybc = sec.ybc, n = sec.nTr;
  const sGirderPre = (P: number, y: number) => P / inp.Ag + (P * ec * (yb - y)) / Ig;
  const sNonComp = (M: number, y: number) => (-M * (yb - y)) / Ig;
  const sComp = (M: number, y: number) => (M * (y - ybc)) / Ic;
  const ys = [0, h * 0.25, h * 0.5, h * 0.75, h];
  const yAll = (extra: number[]) => Array.from(new Set([...ys, ...extra])).sort((p, q) => p - q);
  const tr: StressStage = { name: "Transferencia", pts: yAll([]).map((y) => [y, sGirderPre(Pi_, y) + sNonComp(mid.MDC1 * 12, y)] as [number, number]) };
  const permComp = (y: number) => (y <= h ? sGirderPre(Pe, y) + sNonComp(Mnc, y) + sComp(Mperm, y) : (n * sComp(Mperm, y)));
  const totComp = (y: number) => {
    const MLL = inp.gLLs3 * mid.MLL * 12;
    return y <= h ? sGirderPre(Pe, y) + sNonComp(Mnc, y) + sComp(Mperm + MLL, y) : n * sComp(Mperm + MLL, y);
  };
  const withSlab = (f: (y: number) => number): [number, number][] => {
    const base = yAll([]).map((y) => [y, f(y)] as [number, number]);
    return [...base, [h + 1e-6, f(h + 1e-6)], [H, f(H)]];
  };
  const stages: StressStage[] = [tr, { name: "Servicio I · permanentes", pts: withSlab(permComp) }, { name: "Servicio III · totales", pts: withSlab(totComp) }];
  const stress = { stages, H, h, ybc, limits: { tens: limits.tensIII, comp: limits.compTot } };

  /* ---- resumen de verificaciones complementarias ---- */
  const checks: ExtraCheck[] = [];
  const add = (id: string, label: string, state: CheckState, note: string) => checks.push({ id, label, state, note });
  const dL = Math.abs(losses.total - inp.lossTot);
  add("losses", "Pérdidas supuestas vs. calculadas", dL <= 0.1 * Math.max(losses.total, 1) ? "ok" : "warn",
    `Supuestas ${inp.lossTot.toFixed(1)} ksi · calculadas ${losses.total.toFixed(1)} ksi (${(losses.pctTot * 100).toFixed(1)} %)`);
  add("strands", "Número de torones", strands.ok ? "ok" : "fail", strands.ok ? `Provistos ${nTot} ≥ requeridos ${nReq}` : `Provistos ${nTot} < requeridos ${nReq} (Servicio III)`);
  add("camber", "Contraflecha neta a largo plazo", camber.longTerm >= -1e-9 ? "ok" : "warn", `${camber.longTerm.toFixed(2)} in ${camber.longTerm >= 0 ? "hacia arriba" : "hacia abajo"}`);
  add("iface", "Cortante de interfaz losa–viga", iface.status === "ok" ? "ok" : iface.status === "extra" ? "warn" : "fail",
    iface.status === "ok" ? "Con los estribos provistos" : iface.status === "extra" ? `Requiere ${iface.AvfExtra.toFixed(3)} in²/ft adicionales` : "Vn requerido supera el límite K1·f'c·Acv / K2·Acv");
  add("ped", "Carga peatonal", !pedActive ? "na" : ped.ok ? "ok" : "fail", !pedActive ? "No considerada (ancho efectivo de acera = 0)" : `D/C Mu = ${dcMax.toFixed(2)}`);
  add("fatigue", "Rango de esfuerzo en torones", fat.ok ? (fat.cracked ? "warn" : "ok") : "fail", `γ·Δf = ${fat.dFfac.toFixed(2)} ksi ≤ ${fat.limit} ksi${fat.cracked ? " · sección agrietada: verifique" : ""}`);
  add("ends", "Esfuerzos en el extremo (sin transferencia gradual)", ends.ok ? "ok" : "warn", ends.ok ? "Dentro de los límites" : maxDebond > 0 ? `Desadherir hasta ${maxDebond} torón(es) o colocar acero pasivo` : "Excede límites: acero pasivo");
  add("cde", "c/de ≤ 0.42 (LRFD-98)", cde.ok ? "ok" : "warn", `c/de = ${finite(cde.ratio).toFixed(3)} · criterio retirado en ediciones recientes (φ por deformación)`);
  const failCount = checks.filter((c) => c.state === "fail").length, warnCount = checks.filter((c) => c.state === "warn").length;

  return { geom, geomMatch, losses, lossInput, assumedT: inp.lossT, assumedTot: inp.lossTot, strands, camber, iface, ped, fat, ends, cde, qty, stress, checks, failCount, warnCount };
}
