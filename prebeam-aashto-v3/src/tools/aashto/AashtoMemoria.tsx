import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "../../components/ui";
import { STIRRUP_BARS } from "../../lib/calc";
import type { AashtoResult } from "./engine";
import { computeExtras } from "./extras";

function Tex({ children }: { children: string }) {
  const html = useMemo(() => katex.renderToString(children, { throwOnError: false, displayMode: true, output: "html" }), [children]);
  return <div className="scroll-thin overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: html }} />;
}
function Step({ n, title, refText, children }: { n: number; title: string; refText?: string; children: ReactNode }) {
  return <div className="card break-inside-avoid p-4"><div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[#e1e4d9] pb-3">
    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#111310] font-mono text-[11px] font-bold text-[#c7f36b]">{String(n).padStart(2, "0")}</span>
    <h4 className="text-xs font-extrabold uppercase tracking-[.035em]">{title}</h4>{refText && <Badge tone="blue">{refText}</Badge>}</div>{children}</div>;
}
const n = (v: number, d = 2) => (isFinite(v) ? v.toFixed(d) : "\\infty");

export default function AashtoMemoria({ res }: { res: AashtoResult }) {
  const [idx, setIdx] = useState(res.rows.length - 1);
  const i = Math.min(idx, res.rows.length - 1), r = res.rows[i];
  const inp = res.inp, m = res.mat, s = res.sec, d = res.df, ld = res.loads, sh = r.shear, st = r.stress, L = res.limits;
  const g = res.kind === "int" ? d.int : d.ext;
  const kindTxt = res.kind === "int" ? "interior" : "exterior";
  const IM = 1 + inp.IM / 100;
  const Mlane = (0.64 * r.x * (inp.L - r.x)) / 2;
  const bar = STIRRUP_BARS[sh.bar];
  const cot = 1 / Math.tan((sh.theta * Math.PI) / 180);
  const ex = useMemo(() => computeExtras(res), [res]);
  const lo = ex.losses, cb = ex.camber, fc = ex.iface;
  return <div>
    <div className="no-print mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#cdd1c3] bg-[#e9ece1] p-3">
      <label className="text-[10px] font-extrabold uppercase tracking-[.06em]" htmlFor="aashto-sec">Sección a detallar</label>
      <select id="aashto-sec" value={i} onChange={(e) => setIdx(parseInt(e.target.value))} className="field-control max-w-xs font-mono">
        {res.rows.map((q, k) => <option key={k} value={k}>x = {q.x.toFixed(2)} ft {q.isCritical ? "· crítica dv" : q.isSupport ? "· apoyo" : q.isMid ? "· centro" : ""}</option>)}
      </select>
      <span className="text-[10px] text-slate-500">Pasos 1–3 generales (viga {kindTxt}) · pasos 4–9 para esta sección.</span>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Step n={1} title="Materiales y propiedades" refText="§5.4.2.4 · §5.4.4.2 · §5.9.3">
        <Tex>{String.raw`E_c=33000\,K_1\,w_c^{1.5}\sqrt{f'_c}=33000(1)(${n(inp.wc, 3)})^{1.5}\sqrt{${n(inp.fc, 1)}}=${n(m.Eg, 0)}\ \text{ksi}\qquad n=\dfrac{E_{deck}}{E_{c}}=\dfrac{${n(m.Ed, 0)}}{${n(m.Eg, 0)}}=${n(m.n, 3)}`}</Tex>
        <Tex>{String.raw`f_r=0.24\sqrt{f'_c}=${n(m.fr, 3)}\ \text{ksi}\qquad f_{pe}=f_{pj}-\Delta f_{pT}=${n(inp.fpj, 1)}-${n(inp.lossTot, 1)}=${n(m.fpe, 1)}\ \text{ksi}`}</Tex>
        <Tex>{String.raw`A_{ps}=${n(m.Aps, 3)}\ \text{in}^2\qquad P_e=A_{ps}f_{pe}=${n(m.Pe, 1)}\ \text{kip}\qquad \ell_t=60d_b=${n(m.lt, 1)}\ \text{in}`}</Tex>
        <Tex>{String.raw`b_{ef}=\min\!\left(\tfrac{L}{4},\,12t_s+\max(b_w,\tfrac{b_t}{2}),\,S\right)=${n(s.bEff, 1)}\ \text{in}\Rightarrow I_c=${n(s.Ic, 0)}\ \text{in}^4,\ \bar y_{bc}=${n(s.ybc, 2)}\ \text{in}`}</Tex></Step>
      <Step n={2} title={`Factores de distribución · viga ${kindTxt}`} refText="§4.6.2.2">
        <Tex>{String.raw`K_g=n\,(I+A\,e_g^2)=${n(d.n, 3)}\left(${n(s.Ig, 0)}+${n(s.Ag, 0)}(${n(d.eg, 2)})^2\right)=${n(d.Kg, 0)}\ \text{in}^4`}</Tex>
        {res.kind === "int" ? <>
          <Tex>{String.raw`g_{M,1}=0.06+\left(\tfrac{S}{14}\right)^{0.4}\left(\tfrac{S}{L}\right)^{0.3}\left(\tfrac{K_g}{12Lt_s^3}\right)^{0.1}=${n(g.m1, 3)}\qquad g_{M,2+}=0.075+\left(\tfrac{S}{9.5}\right)^{0.6}\left(\tfrac{S}{L}\right)^{0.2}\left(\tfrac{K_g}{12Lt_s^3}\right)^{0.1}=${n(g.m2, 3)}`}</Tex>
          <Tex>{String.raw`g_{V,1}=0.36+\tfrac{S}{25}=${n(g.v1, 3)}\qquad g_{V,2+}=0.2+\tfrac{S}{12}-\left(\tfrac{S}{35}\right)^2=${n(g.v2, 3)}`}</Tex></> : <>
          <Tex>{String.raw`d_e=${n(d.de, 2)}\ \text{ft}\qquad g_{lever}=1.2\cdot\tfrac12\sum\tfrac{S-u_i}{S}=${n(g.lever, 3)}\qquad e_M=0.77+\tfrac{d_e}{9.1}=${n(d.eM, 3)}\Rightarrow g_{M,2+}=e_M\,g_{int}=${n(g.m2, 3)}`}</Tex>
          <Tex>{String.raw`g_{rigid}=m\left(\tfrac{N_L}{N_b}+\tfrac{X_{ext}\sum e}{\sum x^2}\right)=${n(g.rigid, 3)}\qquad e_V=0.6+\tfrac{d_e}{10}=${n(d.eV, 3)}`}</Tex></>}
        <Tex>{String.raw`\boxed{g_M=${n(g.mGov, 3)}}\ (${g.mGovLabel})\qquad \boxed{g_V=${n(g.vGov, 3)}}\ (${g.vGovLabel})`}</Tex></Step>
      <Step n={3} title="Cargas permanentes por viga" refText="§3.5.1 · §4.6.2.2.1">
        <Tex>{String.raw`w_{DC1}=\dfrac{A_g}{144}w_c=\dfrac{${n(inp.Ag, 0)}}{144}(${n(inp.wc, 3)})=${n(ld.wGirder, 3)}\ \text{k/ft}\qquad w_{slab}=\dfrac{t_s}{12}\,b_{trib}\,w_c=${n(ld.wSlab, 3)}\ \text{k/ft}`}</Tex>
        <Tex>{String.raw`w_{DC3}=\dfrac{2\,w_{barr}}{N_b}=${n(ld.wBarrier, 3)}\ \text{k/ft}\qquad w_{DW}=\dfrac{t_{ws}}{12}\gamma_{ws}\dfrac{W_{road}}{N_b}=${n(ld.wDW, 3)}\ \text{k/ft}`}</Tex></Step>
      <Step n={4} title={`Efectos de la carga viva · x = ${r.x.toFixed(2)} ft`} refText="§3.6.1.2 · §3.6.2.1">
        <Tex>{String.raw`M_{DC1}=\dfrac{w\,x(L-x)}{2}=${n(r.MDC1)}\quad M_{DC2}=${n(r.MDC2)}\quad M_{DC3}=${n(r.MDC3)}\quad M_{DW}=${n(r.MDW)}\ \text{kip·ft}`}</Tex>
        <Tex>{String.raw`M_{LL+IM}=g_M\left[(1+IM)\,M_{veh}+M_{lane}\right]=${n(g.mGov, 3)}\left[${n(IM, 2)}(${n(r.MLLraw)})+${n(Mlane)}\right]=${n(r.MLL)}\ \text{kip·ft}`}</Tex>
        <Tex>{String.raw`V_{DC}=${n(r.VDC)}\quad V_{DW}=${n(r.VDW)}\quad V_{LL+IM}=${n(r.VLL)}\ \text{kip}`}</Tex></Step>
      <Step n={5} title="Combinaciones de carga" refText="Tabla 3.4.1-1">
        <Tex>{String.raw`M_u=\eta\left[${n(inp.gDC, 2)}(M_{DC})+${n(inp.gDW, 2)}M_{DW}+${n(inp.gLL, 2)}M_{LL+IM}\right]=${n(inp.eta, 2)}[\ldots]=${n(r.Mu)}\ \text{kip·ft}`}</Tex>
        <Tex>{String.raw`V_u=\eta\left[${n(inp.gDC, 2)}V_{DC}+${n(inp.gDW, 2)}V_{DW}+${n(inp.gLL, 2)}V_{LL+IM}\right]=${n(r.Vu)}\ \text{kip}`}</Tex>
        <Tex>{String.raw`M_{Serv.I}=${n(r.MsI)}\ \text{kip·ft}\qquad M_{Serv.III}=M_{DC}+M_{DW}+${n(inp.gLLs3, 2)}M_{LL+IM}=${n(r.MsIII)}\ \text{kip·ft}`}</Tex></Step>
      <Step n={6} title="Resistencia a flexión" refText="§5.6.3.1 · §5.6.3.2 · §5.5.4.2">
        <Tex>{String.raw`k=2\left(1.04-\tfrac{f_{py}}{f_{pu}}\right)=${n(m.k, 3)}\qquad d_p=H-\bar y_{ps}=${n(s.H, 1)}-${n(r.ybs, 2)}=${n(r.dp, 2)}\ \text{in}`}</Tex>
        <Tex>{String.raw`c=\dfrac{A_{ps}f_{pu}+A_sf_y}{0.85f'_c\beta_1 b+kA_{ps}f_{pu}/d_p}=${n(r.c, 2)}\ \text{in}\Rightarrow a=\beta_1c=${n(r.a, 2)}\ \text{in}\ \ ${r.a <= inp.ts + 1e-9 ? String.raw`(a\le t_s\text{: rectangular})` : String.raw`(a>t_s\text{: sección T})`}`}</Tex>
        <Tex>{String.raw`f_{ps}=f_{pu}\left(1-k\tfrac{c}{d_p}\right)=${n(r.fps, 1)}\ \text{ksi}\qquad f_{px}=${n(r.fpx, 1)}\ \text{ksi}\ \text{(desarrollo)}`}</Tex>
        <Tex>{String.raw`\varepsilon_t=0.003\tfrac{d_t-c}{c}=${n(r.epsT, 4)}\Rightarrow\phi=${n(r.phi, 3)}\qquad M_n=${n(r.Mn, 1)}\ \Rightarrow\ \boxed{\phi M_n=${n(r.phiMn, 1)}\ \text{kip·ft}}`}</Tex>
        <Tex>{String.raw`\dfrac{M_u}{\phi M_n}=\dfrac{${n(r.Mu, 1)}}{${n(r.phiMn, 1)}}=${n(r.dcM, 3)}\le1.00`}</Tex>
        <Badge tone={r.flexStatus === "fail" ? "red" : r.flexStatus === "ok" ? "green" : "slate"}>{r.flexStatus === "fail" ? "No cumple" : r.flexStatus === "ok" ? "Cumple" : "Sin demanda"}</Badge></Step>
      <Step n={7} title="Refuerzo mínimo por flexión" refText="§5.6.3.3">
        <Tex>{String.raw`M_{cr}=(\gamma_1f_r+\gamma_2f_{cpe})S_c-M_{dnc}\left(\tfrac{S_c}{S_{nc}}-1\right)=${n(r.Mcr, 1)}\ \text{kip·ft}\quad(\gamma_1=1.6,\ \gamma_2=1.1)`}</Tex>
        <Tex>{String.raw`\phi M_n=${n(r.phiMn, 1)}\ \ge\ \min(1.33M_u,\ M_{cr})=\min(${n(1.33 * r.Mu, 1)},\ ${n(r.Mcr, 1)})=${n(r.Mmin, 1)}\ \text{kip·ft}`}</Tex>
        <Badge tone={r.dcMin > 1.0001 ? "red" : "green"}>{r.dcMin > 1.0001 ? "No cumple" : "Cumple"}</Badge></Step>
      <Step n={8} title="Esfuerzos de transferencia y servicio" refText="§5.9.2.3">
        <Tex>{String.raw`f=\dfrac{P}{A_g}\mp\dfrac{P\,e}{S}\pm\dfrac{M}{S}\qquad e=y_b-\bar y_{ps}=${n(inp.yb - r.ybs, 2)}\ \text{in}`}</Tex>
        <Tex>{String.raw`\text{Transferencia: }f_{top}=${n(st.relTop, 3)}\ (\ge-${n(L.relTens, 3)})\quad f_{bot}=${n(st.relBot, 3)}\ (\le${n(L.relComp, 3)})\ \text{ksi}`}</Tex>
        <Tex>{String.raw`\text{Servicio: }f_{top,perm}=${n(st.topPerm, 3)}\ (\le${n(L.compPerm, 3)})\quad f_{top,tot}=${n(st.topTot, 3)}\ (\le${n(L.compTot, 3)})\ \text{ksi}`}</Tex>
        <Tex>{String.raw`\text{Servicio III: }f_{bot}=${n(st.botIII, 3)}\ (\ge-${n(L.tensIII, 3)})\quad f_{deck,tot}=${n(st.deckTot, 3)}\ (\le${n(L.deckTot, 2)})\ \text{ksi}`}</Tex>
        <Badge tone={st.ok ? "green" : "red"}>{st.ok ? "Cumple" : "No cumple"}</Badge></Step>
      <Step n={9} title={`Cortante · MCFT simplificado · x diseño = ${sh.xe.toFixed(2)} ft`} refText="§5.7.3.4.2">
        <Tex>{String.raw`d_v=\max(0.9d_e,\ 0.72H,\ d_e-\tfrac a2)=${n(sh.dv, 2)}\ \text{in}\qquad V_u=${n(sh.Vu)}\ \text{kip},\ M_u=${n(sh.Mu, 1)}\ \text{kip·ft},\ V_p=${n(sh.Vp)}\ \text{kip}`}</Tex>
        <Tex>{String.raw`\varepsilon_s=\dfrac{|M_u|/d_v+|V_u-V_p|-A_{ps}f_{po}}{E_sA_s+E_pA_{ps}}=${n(sh.eps * 1000, 3)}\times10^{-3}\Rightarrow\beta=\dfrac{4.8}{1+750\varepsilon_s}=${n(sh.beta, 2)},\ \theta=29+3500\varepsilon_s=${n(sh.theta, 1)}^\circ`}</Tex>
        <Tex>{String.raw`V_c=0.0316\,\beta\sqrt{f'_c}\,b_vd_v=${n(sh.Vc, 1)}\ \text{kip}\qquad V_s=\dfrac{V_u}{\phi}-V_c-V_p=${n(sh.VsReq, 1)}\ \text{kip}`}</Tex>
        <Tex>{String.raw`s_{teor}=\dfrac{A_vf_yd_v\cot\theta}{V_s}=\dfrac{${n(sh.Av, 2)}(${n(inp.fyv, 0)})(${n(sh.dv, 1)})(${n(cot, 2)})}{${n(Math.max(sh.VsReq, 0), 1)}}=${sh.sTheo > 0 ? n(sh.sTheo) : "\\text{—}"}\ \text{in}`}</Tex>
        <Tex>{String.raw`s_{m\acute ax}=${n(sh.sMax, 1)}\ \text{in}\ (v_u=${n(sh.vuRatio, 3)}\ \text{ksi})\qquad s_{A_{v,min}}=\dfrac{A_vf_y}{0.0316\sqrt{f'_c}b_v}=${n(sh.sMin, 1)}\ \text{in}\Rightarrow\boxed{s=${sh.sReal > 0 ? n(sh.sReal, sh.sReal % 1 ? 1 : 0) : "\\text{—}"}\ \text{in}}`}</Tex>
        <Tex>{String.raw`\phi V_n=\phi\min(V_c+V_s+V_p,\ 0.25f'_cb_vd_v+V_p)=${n(sh.phiVn, 1)}\ \text{kip}\Rightarrow \dfrac{V_u}{\phi V_n}=${n(sh.dc, 3)}`}</Tex>
        <Tex>{String.raw`A_{ps}f_{px}+A_sf_y=${n(sh.longCap, 0)}\ \ge\ \dfrac{|M_u|}{d_v\phi_f}+\left(\left|\dfrac{V_u}{\phi}-V_p\right|-0.5V_s\right)\cot\theta=${n(sh.longReq, 0)}\ \text{kip}\ \ (§5.7.3.5)`}</Tex>
        <p className="text-[11px] text-slate-500">Barra {bar?.label ?? sh.bar} · {inp.legs} ramales.</p>
        <Badge tone={sh.status === "fail" || !sh.longOk ? "red" : sh.status === "ok" ? "green" : "amber"}>{sh.status === "fail" ? "No cumple" : !sh.longOk ? "Longitudinal no cumple" : sh.status === "ok" ? "Cumple" : "Av,mín"}</Badge></Step>
      <Step n={10} title="Pérdidas de presfuerzo por componentes (centro de luz)" refText="§5.9.5">
        <Tex>{String.raw`f_{cir}=\tfrac{P_i}{A}+\tfrac{P_ie^2}{I}-\tfrac{M_ge}{I}=${n(lo.fcir, 3)}\ \text{ksi}\qquad f_{cds}=${n(lo.fcds, 3)}\ \text{ksi}`}</Tex>
        <Tex>{String.raw`\Delta f_{ES}=${n(lo.ES, 2)}\quad \Delta f_{SH}=17-0.15\,RH=${n(lo.SH, 2)}\quad \Delta f_{CR_c}=12f_{cir}-7f_{cds}=${n(lo.CRc, 2)}\quad \Delta f_{CR_s}=${n(lo.CRs, 2)}\ \text{ksi}`}</Tex>
        <Tex>{String.raw`\Delta f_{pT}=${n(lo.total, 2)}\ \text{ksi}\ (${n(lo.pctTot * 100, 1)}\%\,f_{pj})\quad f_{pe}=${n(lo.fpeCalc, 1)}\ \text{ksi}`}</Tex></Step>
      <Step n={11} title="Contraflecha y deflexiones (↑ positivo)" refText="PCI · multiplicadores">
        <Tex>{String.raw`\Delta_{CI}=${n(cb.CI, 3)}\quad \Delta_{PP}=${n(cb.DPP, 3)}\quad \Delta_{losa}=${n(cb.DL, 3)}\quad \Delta_{SI}=${n(cb.DSI, 3)}\ \text{in}`}</Tex>
        <Tex>{String.raw`\Delta_{montaje}=1.8\Delta_{CI}-1.85\Delta_{PP}\ \Rightarrow\ ${n(cb.erection, 3)}\ \text{in}\qquad \Delta_{LP}=${n(cb.longTerm, 3)}\ \text{in}`}</Tex></Step>
      <Step n={12} title="Cortante de interfaz losa–viga" refText="§5.7.4">
        <Tex>{String.raw`v_{ui}=\dfrac{V_{u1}}{b_vd_v}=\dfrac{${n(fc.Vu1, 1)}}{${n(fc.dv, 1)}}\ \text{kip/in}\qquad V_n=cA_{cv}+\mu(A_{vf}f_y+P_c)=${n(fc.VnReq, 3)}\ \text{kip/in req.}`}</Tex>
        <Tex>{String.raw`A_{vf,req}=${n(fc.AvfReq * 12, 3)}\quad A_{vf,prov}=${n(fc.AvfProv * 12, 3)}\quad A_{vf,min}=${n(fc.AvfMin * 12, 3)}\ \text{in}^2/\text{ft}`}</Tex></Step>
    </div></div>;
}
