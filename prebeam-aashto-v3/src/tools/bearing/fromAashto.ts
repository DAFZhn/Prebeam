/**
 * Adaptador viga AASHTO → apoyo elastomérico.
 *
 * Usa tipado ESTRUCTURAL: `AashtoLike` es un subconjunto de `AashtoResult` (src/tools/aashto/engine.ts), de modo que
 * en PreBeam se llama directamente `bearingInputsFromAashto(result)` usando la misma envolvente liveAt que la viga.
 *
 * Reacciones por apoyo (kip, SIN factorizar), tomadas de la fila del apoyo (x = 0) de la viga gobernante:
 *   PDC = VDC (peso propio + losa + acartelamiento + barreras + diafragma)
 *   PDW = VDW (superficie de rodadura)
 *   PLL = VLL (HL-93 con IM y factor de distribución de cortante)
 */
import { liveAt } from "../aashto/engine";
import { DEFAULT_BEARING, type BearingInputs } from "./engine";
import { liveEndRotationHL93, thetaMidPoint, thetaUniform } from "./rotation";

export interface AashtoRowLike {
  x: number;
  isSupport?: boolean;
  VDC: number;
  VDW: number;
  VLL: number;
  ybs: number;
}
export interface AashtoLike {
  kind?: string;
  inp: { L: number; IM: number; supportW: number; endDist: number; bb: number; yb: number; skew?: number };
  mat: { Eg: number; Pe: number };
  sec: { Ic: number; Ig: number };
  loads: { wGirder: number; wSlab: number; wHaunch: number; wBarrier: number; wDW: number; Pdia: number };
  defl: { df: number };
  /** filas densas si existen (res.dense), si no las de estación (res.rows) */
  dense?: AashtoRowLike[];
  rows: AashtoRowLike[];
}

export interface AashtoImport {
  inputs: BearingInputs;
  notes: string[];
  detail: {
    thetaLL: number;
    thetaLLsplit: { truck: number; tandem: number; lane: number; governs: string };
    thetaDL: number;
    thetaPS: number;
    thetaPermEst: number;
    Lexp: number;
  };
}

/** Rotación de extremo por camber del pretensado: θ = −Pe·∫₀^{L/2} e(x)dx / (E·Ig) (momento-área, viga simétrica) */
function prestressRotation(res: AashtoLike): number {
  const rows = (res.dense && res.dense.length ? res.dense : res.rows).filter((r) => r.x <= res.inp.L / 2 + 1e-9).sort((a, b) => a.x - b.x);
  if (rows.length < 2) return 0;
  let area = 0;
  for (let i = 1; i < rows.length; i++) {
    const e0 = res.inp.yb - rows[i - 1].ybs, e1 = res.inp.yb - rows[i].ybs;
    area += ((e0 + e1) / 2) * (rows[i].x - rows[i - 1].x) * 12; // in²
  }
  return (res.mat.Pe * area) / (res.mat.Eg * res.sec.Ig);
}

export function bearingInputsFromAashto(res: AashtoLike, base: Partial<BearingInputs> = {}): AashtoImport {
  const notes: string[] = [];
  const rows = res.dense && res.dense.length ? res.dense : res.rows;
  const r0 = rows.find((r) => r.isSupport) ?? rows.reduce((p, r) => (r.x < p.x ? r : p), rows[0]);
  const { L, IM } = res.inp;
  const E = res.mat.Eg;
  // El factor de distribución se conserva. El carril no lleva incremento dinámico.
  const {Vveh,Vlane}=liveAt(L,r0.x);
  const amplified=Vveh*(1+IM/100)+Vlane;
  const PLLnoIM=amplified>0 ? r0.VLL*((Vveh+Vlane)/amplified) : 0;

  /* rotación por carga viva (HL-93, inercia compuesta, factor de distribución de deflexión) */
  const ll = liveEndRotationHL93({ L, E, I: res.sec.Ic, IM, df: res.defl.df });

  /* rotación permanente estimada: peso propio y losa sobre Ig, barreras y DW sobre Ic, menos camber del pretensado */
  const { wGirder, wSlab, wHaunch, wBarrier, wDW, Pdia } = res.loads;
  const thDL =
    thetaUniform(wGirder + wSlab + wHaunch, L, E, res.sec.Ig) +
    thetaMidPoint(Pdia, L, E, res.sec.Ig) +
    thetaUniform(wBarrier + wDW, L, E, res.sec.Ic);
  const thPS = prestressRotation(res);
  const thPermEst = thDL - thPS;
  const thPerm = thPermEst;

  notes.push(`Reacciones tomadas en x = ${r0.x.toFixed(2)} ft de la viga ${res.kind === "ext" ? "exterior" : res.kind === "int" ? "interior" : "gobernante"}: PDC = ${r0.VDC.toFixed(2)}, PDW = ${r0.VDW.toFixed(2)}, PLL = ${r0.VLL.toFixed(2)} kip (PLL incluye IM y factor de distribución).`);
  notes.push("PLL sin IM = "+PLLnoIM.toFixed(2)+" kip. Se retira el impacto únicamente del vehículo.");
  notes.push(`Rotación por carga viva θLL = ${ll.theta.toFixed(5)} rad (${ll.governs}, df = ${res.defl.df.toFixed(3)}).`);
  notes.push(`Rotación permanente estimada = ${thDL.toFixed(5)} (cargas) − ${thPS.toFixed(5)} (camber) = ${thPermEst.toFixed(5)} rad; se usa ${thPerm.toFixed(5)} rad (se revisan ambos bordes).`);
  notes.push("Longitud de dilatación Lexp = L/2 (apoyos en ambos extremos que comparten el movimiento). Si un extremo es fijo, use Lexp = L.");

  const Wmax = Math.max(0, res.inp.bb - 4); // 1 in de chaflán + 1 in de holgura por lado
  const inputs: BearingInputs = {
    ...DEFAULT_BEARING,
    PDC: r0.VDC,
    PDW: r0.VDW,
    PLL: r0.VLL,
    PLLnoIM,
    thPerm,
    thLL: ll.theta,
    Lexp: L / 2,
    Lmax: res.inp.supportW,
    Wmax,
    L: Math.min(DEFAULT_BEARING.L, res.inp.supportW || DEFAULT_BEARING.L),
    W: Wmax > 0 ? Math.min(DEFAULT_BEARING.W, Wmax) : DEFAULT_BEARING.W,
    ...base,
  };
  return { inputs, notes, detail: { thetaLL: ll.theta, thetaLLsplit: { truck: ll.truck, tandem: ll.tandem, lane: ll.lane, governs: ll.governs }, thetaDL: thDL, thetaPS: thPS, thetaPermEst: thPermEst, Lexp: L / 2 } };
}
