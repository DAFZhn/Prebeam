/**
 * Dimensionamiento automático del apoyo: busca L, W, hri, n y hs que cumplan todas las verificaciones
 * del Método A y/o B con el menor volumen de apoyo. Usa el mismo analyzeBearing() que la verificación manual.
 */
import { analyzeBearing, emptyCurves, plateRequirements, STEEL_GAUGES, LIM, type BearingInputs, type BearingMethod, type BearingResult } from "./engine";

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

  if (!(opt.step>0 && Number.isFinite(opt.step) && opt.maxUtil>0 && opt.maxUtil<=1 &&
    Number.isInteger(opt.maxLayers) && opt.maxLayers>0 && opt.hriOptions.every(t=>t>0&&Number.isFinite(t)))) {
    return {candidates:[],evaluated:0,messages:["Revisa las opciones de búsqueda."]};
  }
  const size=(1+Math.floor((Lmax-Lmin)/opt.step))*(1+Math.floor((Wmax-Wmin)/opt.step))
    *opt.maxLayers*opt.methods.length*opt.hriOptions.length;
  if(!Number.isFinite(size)||size>500000)return {candidates:[],evaluated:0,messages:["Aumenta el paso o reduce las dimensiones máximas para acotar la búsqueda."]};
  if((base.upliftService??0)>=(base.Pmin || base.PDC))
    return {candidates:[],evaluated:0,messages:["Sin compresión neta. Revisa el levantamiento y la reacción mínima antes de dimensionar."]};
  if((base.Hextreme??0)>0 && !base.extremePhi)
    return {candidates:[],evaluated:0,messages:["Falta φ de evento extremo. Consulta la edición del proyecto."]};
  if((base.fixity==="fixed" || base.friction===0 || base.Hext>0 || (base.Hextreme??0)>0) && (base.Hext<=0 || base.anchorQty<=0 || base.anchorDia<=0))
    return {candidates:[],evaluated:0,messages:["Completa Hext, la cantidad y el diámetro de los pernos de anclaje antes de dimensionar."]};
  if(Object.keys(emptyCurves).some(k=>Number(base[k as keyof BearingInputs])>0))messages.push("Las deformaciones de la geometría original se sustituyen por estimaciones al cambiar dimensiones o capas. Verifica el nuevo apoyo con las curvas correspondientes.");
  if((base.plateNetRatio??1)<1)messages.push("Se mantiene la proporción neta de la lámina en todas las alternativas. Confírmala para la geometría seleccionada.");
  let rejectedAnchor=0;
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
            const req = plateRequirements(hri,s,sl,base.Fy,base.plateNetRatio).hsReq;
            const hs = STEEL_GAUGES.find((g) => g >= req / opt.maxUtil);
            if (hs === undefined) continue;
            const changed = L!==base.L || W!==base.W || hri!==base.hri || hre!==base.hre || n!==base.nInt;
            const inputs: BearingInputs = { ...base, ...(changed || method!==base.method ? emptyCurves : {}), method, L, W, hri, hre, nInt:n, hs };
            evaluated++;
            const r = analyzeBearing(inputs);
            if (!r.ok) continue;
            if (r.checks.some(c=>c.scope==="anchorage" && (!c.ok || c.dc>opt.maxUtil))) rejectedAnchor++;
            if (!r.allOk || r.util > opt.maxUtil) continue;
            list.push({ method, L, W, hri, hre, hs, nInt: n, H: r.geom.H, hrt: r.geom.hrt, volume: r.geom.volume, util: r.util, result: r, inputs });
            break; /* con más capas solo crece el volumen */
          }
        }
      }
    }
    list.sort((a, b) => a.volume - b.volume || a.util - b.util);
    out.push(...list.slice(0, opt.top));
    if (!list.length) messages.push(`Método ${method}: ninguna alternativa satisface los controles con L ≤ ${Lmax} in y W ≤ ${Wmax} in. Revisa los datos y las comprobaciones pendientes.`);
  }
  if(rejectedAnchor)messages.push("Se descartaron "+rejectedAnchor+" combinaciones con anclaje insuficiente, incompleto o superior al D/C objetivo.");
  out.sort((a, b) => a.volume - b.volume || a.util - b.util);
  return { candidates: out, evaluated, messages };
}
