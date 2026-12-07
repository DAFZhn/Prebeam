/**
 * Dimensionamiento automático del apoyo: busca L, W, hri, n y hs que cumplan todas las verificaciones
 * del Método A y/o B con el menor volumen de apoyo. Usa el mismo analyzeBearing() que la verificación manual.
 */
import { analyzeBearing, STEEL_GAUGES, LIM, type BearingInputs, type BearingMethod, type BearingResult } from "./engine";

export interface DesignOptions {
  methods: BearingMethod[];
  step: number; // incremento de L y W (in)
  hriOptions: number[];
  maxLayers: number;
  maxUtil: number; // D/C máximo aceptado (≤ 1)
  top: number; // candidatos por método
}

export const DEFAULT_DESIGN_OPTIONS: DesignOptions = {
  methods: ["B", "A"],
  step: 1,
  hriOptions: [0.375, 0.5, 0.625, 0.75],
  maxLayers: 12,
  maxUtil: 0.95,
  top: 6,
};

export interface Candidate {
  method: BearingMethod;
  L: number;
  W: number;
  hri: number;
  hre: number;
  hs: number;
  nInt: number;
  H: number;
  hrt: number;
  volume: number;
  util: number;
  result: BearingResult;
  inputs: BearingInputs;
}

export interface DesignOutcome {
  candidates: Candidate[];
  evaluated: number;
  messages: string[];
}

/** Cubierta: 1/4 in o el múltiplo de 1/16 in inmediatamente menor que 0.7·hri */
const coverFor = (hri: number) => Math.max(0.125, Math.min(0.25, Math.floor(LIM.common.cover * hri * 16 + 1e-9) / 16));

export function designBearing(base: BearingInputs, opt: DesignOptions = DEFAULT_DESIGN_OPTIONS): DesignOutcome {
  const messages: string[] = [];
  const out: Candidate[] = [];
  let evaluated = 0;

  const Lmax = base.Lmax > 0 ? base.Lmax : 16;
  const Wmax = base.Wmax > 0 ? base.Wmax : 36;
  const Lmin = Math.min(6, Lmax), Wmin = Math.min(8, Wmax);

  const PTL = base.PDC + base.PDW + base.PLL;
  if (!(PTL > 0)) return { candidates: [], evaluated: 0, messages: ["Ingrese las reacciones verticales para dimensionar."] };

  /* movimiento aproximado para acotar hrt (el análisis completo lo recalcula) */
  const probe = analyzeBearing({ ...base, L: Lmax, W: Wmax, hri: 0.5, nInt: 2, hre: 0.25, hs: 0.1196, Lmax: 0, Wmax: 0 });
  if (!probe.ok) return { candidates: [], evaluated: 0, messages: probe.errors };
  const dS = probe.movement.dRes;

  for (const method of opt.methods) {
    const list: Candidate[] = [];
    const sigCap = method === "A" ? (base.fixity === "fixed" ? 1.25 * 1.1 : 1.25) : base.fixity === "fixed" ? 1.75 : 1.6;
    for (let L = Lmin; L <= Lmax + 1e-9; L += opt.step) {
      for (let W = Wmin; W <= Wmax + 1e-9; W += opt.step) {
        if (PTL / (L * W) > sigCap) continue;
        for (const hri of opt.hriOptions) {
          const hre = coverFor(hri);
          const nMin = Math.max(1, Math.ceil((2 * dS - 2 * hre) / hri - 1e-9));
          for (let n = nMin; n <= opt.maxLayers; n++) {
            const hrt = n * hri + 2 * hre;
            if (method === "A" && hrt > Math.min(L, W) / 3) break;
            /* placa: la más delgada que cumpla servicio y fatiga */
            const s = PTL / (L * W), sl = base.PLL / (L * W);
            const hmax = Math.max(hri, hre);
            const req = Math.max(LIM.common.hsMin, (3 * hmax * s) / base.Fy, (2 * hmax * sl) / LIM.common.dFth);
            const hs = STEEL_GAUGES.find((g) => g >= req - 1e-9);
            if (hs === undefined) continue;
            const inputs: BearingInputs = { ...base, method, L, W, hri, hre, nInt: n, hs };
            evaluated++;
            const r = analyzeBearing(inputs);
            if (!r.ok || !r.bearingOk || r.util > opt.maxUtil + 1e-9) continue;
            list.push({ method, L, W, hri, hre, hs, nInt: n, H: r.geom.H, hrt: r.geom.hrt, volume: r.geom.volume, util: r.util, result: r, inputs });
            break; /* con más capas solo crece el volumen */
          }
        }
      }
    }
    list.sort((a, b) => a.volume - b.volume || a.util - b.util);
    out.push(...list.slice(0, opt.top));
    if (!list.length) messages.push(`Método ${method}: ninguna combinación cumple dentro de L ≤ ${Lmax} in y W ≤ ${Wmax} in. Aumente el espacio disponible, mejore G o reduzca rotaciones y movimientos.`);
  }
  out.sort((a, b) => a.volume - b.volume || a.util - b.util);
  return { candidates: out, evaluated, messages };
}
