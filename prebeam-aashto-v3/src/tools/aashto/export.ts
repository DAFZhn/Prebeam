import type { AashtoResult } from "./engine";

/** CSV de la tabla de diseño por estaciones (UTF-8 con BOM, separador coma) */
export function exportAashtoCsv(res: AashtoResult, name = "viga_puente_aashto") {
  const head = ["x (ft)", "x diseno (ft)", "M DC1 (kip-ft)", "M DC2 (kip-ft)", "M DC3 (kip-ft)", "M DW (kip-ft)", "M LL+IM (kip-ft)", "M Serv I (kip-ft)", "M Serv III (kip-ft)", "Mu Res I (kip-ft)",
    "V DC (kip)", "V DW (kip)", "V LL+IM (kip)", "Vu Res I (kip)",
    "dp (in)", "c (in)", "a (in)", "fps (ksi)", "fpx (ksi)", "et", "phi", "phiMn (kip-ft)", "Mu/phiMn", "Mcr (kip-ft)", "Mmin (kip-ft)", "Mmin/phiMn", "Estado flexion",
    "Transf sup (ksi)", "Transf inf (ksi)", "Serv sup perm (ksi)", "Serv sup total (ksi)", "Serv III inf (ksi)", "Losa perm (ksi)", "Losa total (ksi)", "Fatiga sup (ksi)", "D/C esfuerzos", "Estado esfuerzos",
    "Vu diseno (kip)", "Mu conc (kip-ft)", "dv (in)", "es x1000", "theta (deg)", "beta", "Vc (kip)", "Vp (kip)", "Vs req (kip)", "s teorico (in)", "s max (in)", "s real (in)", "phiVn (kip)", "D/C cortante", "D/C long", "Estado cortante"];
  const f = (n: number) => (isFinite(n) ? n.toFixed(3) : "inf");
  const lines = res.rows.map((r) => [
    f(r.x), f(r.xe), f(r.MDC1), f(r.MDC2), f(r.MDC3), f(r.MDW), f(r.MLL), f(r.MsI), f(r.MsIII), f(r.Mu), f(r.VDC), f(r.VDW), f(r.VLL), f(r.Vu),
    f(r.dp), f(r.c), f(r.a), f(r.fps), f(r.fpx), f(r.epsT), f(r.phi), f(r.phiMn), f(r.dcM), f(r.Mcr), f(r.Mmin), f(r.dcMin), r.flexStatus,
    f(r.stress.relTop), f(r.stress.relBot), f(r.stress.topPerm), f(r.stress.topTot), f(r.stress.botIII), f(r.stress.deckPerm), f(r.stress.deckTot), f(r.stress.fatTop), f(r.stress.dc), r.stress.ok ? "ok" : "fail",
    f(r.shear.Vu), f(r.shear.Mu), f(r.shear.dv), f(r.shear.eps * 1000), f(r.shear.theta), f(r.shear.beta), f(r.shear.Vc), f(r.shear.Vp), f(Math.max(0, r.shear.VsReq)), f(r.shear.sTheo), f(r.shear.sMax), f(r.shear.sReal), f(r.shear.phiVn), f(r.shear.dc), f(r.shear.longDc), r.shear.status,
  ].join(","));
  const blob = new Blob(["\ufeff" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(url);
}
