import type { AashtoResult } from "./engine";
export function aashtoPlotData(res:AashtoResult){
  const inp = res.inp, half = inp.L / 2;
  const data = res.dense.map((r) => ({
    x: Math.round(r.x * 1000) / 1000,
    Mu: r.Mu, phiMn: r.phiMn, Mmin: r.Mmin, MsI: r.MsI,
    dc1: r.MDC1, dc2: r.MDC2, dc3: r.MDC3, dw: r.MDW, ll: r.MLL,
    Vu: r.shear.Vu, phiVn: r.shear.phiVn, phiVnMax: r.shear.phiVnMax, Vc: inp.phiV * r.shear.Vc,
    sReal: r.shear.sReal > 0 ? r.shear.sReal : null, sMax: r.shear.sMax, sTheo: r.shear.sTheo > 0 ? Math.min(r.shear.sTheo, 60) : null,
    relTop: r.stress.relTop, relBot: r.stress.relBot, topPerm: r.stress.topPerm, topTot: r.stress.topTot, botIII: r.stress.botIII, deckTot: r.stress.deckTot,
    dcM: r.dcM, dcV: r.shear.dc, dcS: r.stress.dc, dcL: isFinite(r.shear.longDc) ? Math.min(r.shear.longDc, 2) : 2, dcMin: r.dcMin,
    theta: r.shear.theta, beta: r.shear.beta,
  }));
  return {data,half,xCrit:res.xCrit,limits:res.limits};
}
