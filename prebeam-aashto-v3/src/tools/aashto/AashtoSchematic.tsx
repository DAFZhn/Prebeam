import { Badge } from "../../components/ui";
import { STIRRUP_BARS } from "../../lib/calc";
import type { AashtoInputs, AashtoResult } from "./engine";
import { f2, kindName } from "./format";

const INK = "#111310";

/** Sección transversal del puente: losa, barreras, vigas, carriles y cotas */
export function CrossSection({ inp, res }: { inp: AashtoInputs; res: AashtoResult }) {
  const W = res.df.W, nb = inp.nb;
  const sc = Math.min(40, 880 / W), si = sc / 12; // px/ft y px/in
  const X0 = 60 + (880 - W * sc) / 2;
  const barH = 32, top = 40 + barH * si;
  const deckT = Math.max(5, inp.ts * si), haunchT = Math.max(inp.haunch * si, inp.haunch > 0 ? 2 : 0);
  const yDeck = top, yGirTop = yDeck + deckT + haunchT, yGirBot = yGirTop + inp.h * si;
  const vbH = yGirBot + 112;
  const gx = (j: number) => X0 + (inp.overhang + j * inp.S) * sc;
  const hl = res.kind === "int" ? Math.min(1, nb - 1) : 0;
  const tt = Math.min(0.1 * inp.h, 9), tb = 0.17 * inp.h;
  const girder = (cx: number) => {
    const p = (dx: number, y: number) => `${(cx + dx * si).toFixed(1)},${(yGirBot - y * si).toFixed(1)}`;
    const bt = inp.bt / 2, bb = inp.bb / 2, bw = inp.bw / 2, h = inp.h;
    return [p(-bb, 0), p(bb, 0), p(bb, tb * 0.55), p(bw, tb * 1.05), p(bw, h - tt - 0.08 * h), p(bt, h - tt), p(bt, h), p(-bt, h), p(-bt, h - tt), p(-bw, h - tt - 0.08 * h), p(-bw, tb * 1.05), p(-bb, tb * 0.55)].join(" ");
  };
  const bw = inp.barrierW * si;
  const roadL = X0 + (inp.barrierW / 12) * sc;
  const nL = res.df.nLanes;
  const dimY = yGirBot + 38;
  return <div className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe2d7] px-4 py-4">
      <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">Sección transversal del puente</h3>
        <p className="mt-1 text-[10px] text-slate-500">Esquema indicativo (la forma de la viga es aproximada). Viga de diseño resaltada.</p></div>
      <div className="flex flex-wrap gap-1.5"><Badge tone="blue">{nb} vigas @ {f2(inp.S, 2)} ft</Badge><Badge tone="green">{nL} carril{nL > 1 ? "es" : ""} de diseño</Badge><Badge tone="amber">Viga {kindName(res.kind)}</Badge></div>
    </div>
    <div className="scroll-thin overflow-x-auto p-4">
      <svg viewBox={`0 0 1000 ${vbH}`} className="w-full min-w-[760px]" role="img" aria-label="Sección transversal del puente con vigas, losa y barreras">
        <defs><pattern id="aa-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#a8ad9e" /></pattern></defs>
        {/* carriles */}
        {Array.from({ length: nL }, (_, k) => <g key={k}>
          <rect x={roadL + 12 * k * sc + 2} y={yDeck - 14} width={12 * sc - 4} height={8} fill={k % 2 ? "#ff6038" : "#c7f36b"} opacity={0.55} stroke={INK} strokeWidth={0.6} />
          <text x={roadL + (12 * k + 6) * sc} y={yDeck - 18} textAnchor="middle" fontSize="9" fontWeight="700" fill="#51574b">CARRIL {k + 1}</text>
        </g>)}
        {/* barreras */}
        <rect x={X0} y={yDeck - barH * si} width={bw} height={barH * si} fill="#9a9f91" stroke={INK} strokeWidth="1.2" />
        <rect x={X0 + W * sc - bw} y={yDeck - barH * si} width={bw} height={barH * si} fill="#9a9f91" stroke={INK} strokeWidth="1.2" />
        {/* losa */}
        <rect x={X0} y={yDeck} width={W * sc} height={deckT} fill="url(#aa-hatch)" stroke={INK} strokeWidth="1.5" />
        <rect x={X0} y={yDeck} width={W * sc} height={deckT} fill="#e5e8dc" opacity={0.55} />
        {/* vigas */}
        {Array.from({ length: nb }, (_, j) => {
          const cx = gx(j), on = j === hl;
          return <g key={j}>
            {haunchT > 0 && <rect x={cx - (inp.bt / 2) * si} y={yDeck + deckT} width={inp.bt * si} height={haunchT} fill="#c8cbbf" stroke={INK} strokeWidth="0.8" />}
            <polygon points={girder(cx)} fill={on ? "#c7f36b" : "#f4f5ee"} stroke={INK} strokeWidth={on ? 2 : 1.3} />
            <text x={cx} y={yGirBot + 15} textAnchor="middle" fontSize="10" fontWeight="800" fill={on ? "#455c18" : "#68705f"}>V{j + 1}{on ? " ●" : ""}</text>
          </g>;
        })}
        {/* cotas */}
        <line x1={X0} y1={dimY} x2={X0 + W * sc} y2={dimY} stroke="#68705f" />
        {[0, ...Array.from({ length: nb }, (_, j) => inp.overhang + j * inp.S), W].map((u, i, arr) => {
          if (i === 0) return null;
          const a = arr[i - 1], x1 = X0 + a * sc, x2 = X0 + u * sc;
          return <g key={i}>
            <line x1={x1} y1={dimY - 5} x2={x1} y2={dimY + 5} stroke="#68705f" /><line x1={x2} y1={dimY - 5} x2={x2} y2={dimY + 5} stroke="#68705f" />
            {x2 - x1 > 34 && <text x={(x1 + x2) / 2} y={dimY + 17} textAnchor="middle" fontSize="10" fill="#51574b" fontFamily="IBM Plex Mono, monospace">{f2(u - a, 2)} ft</text>}
          </g>;
        })}
        <text x={X0 + (W * sc) / 2} y={dimY + 38} textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>Ancho total = {f2(W, 2)} ft · calzada = {f2(res.df.roadway, 2)} ft</text>
        <text x={X0 + W * sc + 6} y={yDeck + deckT / 2 + 3} fontSize="9" fill="#51574b" fontFamily="IBM Plex Mono, monospace">ts = {f2(inp.ts, 1)}″</text>
        <text x={X0 + W * sc + 6} y={yGirTop + (inp.h * si) / 2} fontSize="9" fill="#51574b" fontFamily="IBM Plex Mono, monospace">h = {f2(inp.h, 1)}″</text>
      </svg>
    </div>
  </div>;
}

/** Elevación de la semi-luz: perfil de torones, estribos y secciones de diseño */
export function BeamElevation({ inp, res }: { inp: AashtoInputs; res: AashtoResult }) {
  const half = inp.L / 2, X0 = 70, X1 = 930, sc = (X1 - X0) / half;
  const px = (x: number) => X0 + x * sc;
  const yTop = 95, yBot = 215, sv = (yBot - yTop) / res.H;
  const yy = (yb: number) => yBot - yb * sv;
  const maxS = Math.max(...res.zones.map((z) => z.s), 1);
  const stirrups: number[] = [];
  res.zones.forEach((z) => { if (z.s <= 0) return; for (let j = 0; j < z.count; j++) { const x = z.from + ((j + 0.5) * z.s) / 12; if (x < z.to + 1e-6) stirrups.push(x); } });
  const hpL = inp.hHp * inp.L;
  const bar = STIRRUP_BARS[inp.stirrupBar];
  const gTop = yy(inp.h);
  return <div className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe2d7] px-4 py-4">
      <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">Elevación · torones y estribos</h3>
        <p className="mt-1 text-[10px] text-slate-500">Semi-luz a escala horizontal; la viga es simétrica respecto a CL. La escala vertical se ajusta para visualizar el perfil.</p></div>
      <div className="flex flex-wrap gap-1.5"><Badge tone="red">{Array.from(new Set(res.zones.filter((z) => z.s > 0).map((z) => z.bar))).join(" / ") || inp.stirrupBar} · {inp.legs} ramales</Badge><Badge tone="blue">{res.stirrupsHalf} / semi-luz</Badge><Badge tone="green">{res.stirrupsTotal} en la viga</Badge></div>
    </div>
    <div className="scroll-thin overflow-x-auto p-4">
      <svg viewBox="0 0 1000 330" className="w-full min-w-[760px]" role="img" aria-label="Elevación de la viga con perfil de torones y estribos">
        <defs><pattern id="aa-h2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#a8ad9e" /></pattern></defs>
        <rect x={X0} y={yTop} width={X1 - X0} height={yBot - yTop} fill="#fafbf5" stroke={INK} strokeWidth="2" />
        <rect x={X0} y={yTop} width={X1 - X0} height={(inp.ts + inp.haunch) * sv} fill="url(#aa-h2)" opacity={0.8} />
        <line x1={X0} y1={gTop} x2={X1} y2={gTop} stroke="#7a8170" strokeDasharray="5 4" />
        {res.zones.map((z, i) => { const w = (z.to - z.from) * sc, op = z.s > 0 ? 0.1 + 0.4 * (1 - z.s / maxS) : 0; return <g key={i}>
          <rect x={px(z.from)} y={gTop} width={w} height={yBot - gTop} fill={z.s > 0 ? "#ff6038" : "url(#aa-h2)"} fillOpacity={z.s > 0 ? op : 0.35} />
          {i > 0 && <line x1={px(z.from)} y1={yTop - 38} x2={px(z.from)} y2={yBot + 36} stroke="#c8cdbd" strokeDasharray="2 3" />}</g>; })}
        {stirrups.map((x, i) => <line key={i} x1={px(x)} y1={gTop + 5} x2={px(x)} y2={yBot - 5} stroke="#b83414" strokeWidth="1" />)}
        {/* torones */}
        {inp.sQty > 0 && <line x1={X0} y1={yy(inp.sY)} x2={X1} y2={yy(inp.sY)} stroke={INK} strokeWidth="3" />}
        {inp.hQty > 0 && <polyline points={`${px(0)},${yy(inp.hYEnd)} ${px(Math.min(hpL, half))},${yy(inp.hYMid)} ${X1},${yy(inp.hYMid)}`} fill="none" stroke="#2b6cb0" strokeWidth="3" />}
        <text x={X1 - 6} y={yBot + 16} textAnchor="end" fontSize="10" fill={INK} fontWeight="700">Aps = {f2(res.mat.Aps, 2)} in²</text>
        {/* apoyo */}
        <polygon points={`${X0},${yBot} ${X0 - 22},${yBot + 28} ${X0 + 22},${yBot + 28}`} fill={INK} />
        <line x1={X0 - 32} y1={yBot + 30} x2={X0 + 32} y2={yBot + 30} stroke={INK} strokeWidth="3" />
        <text x={X0} y={yBot + 46} textAnchor="middle" fontSize="10" fill="#51574b" fontWeight="700">APOYO</text>
        <line x1={X1} y1={yTop - 40} x2={X1} y2={yBot + 40} stroke="#617c25" strokeWidth="1.5" strokeDasharray="10 4 2 4" />
        <text x={X1} y={yTop - 46} textAnchor="middle" fontSize="10" fill="#455c18" fontWeight="700">CL · L/2</text>
        {res.xCrit > 0 && res.xCrit < half && <g><line x1={px(res.xCrit)} y1={yTop - 4} x2={px(res.xCrit)} y2={yBot + 4} stroke="#e9b919" strokeWidth="2" />
          <text x={px(res.xCrit)} y={yBot + 62} textAnchor="middle" fontSize="10" fill="#765b08" fontWeight="700">SECCIÓN CRÍTICA dv</text></g>}
        {inp.hQty > 0 && hpL < half && <g><line x1={px(hpL)} y1={yTop - 4} x2={px(hpL)} y2={yBot + 4} stroke="#2b6cb0" strokeDasharray="3 3" />
          <text x={px(hpL)} y={yBot + 76} textAnchor="middle" fontSize="10" fill="#2b6cb0" fontWeight="700">PUNTO DE HARPEO</text></g>}
        {res.zones.map((z, i) => { const w = (z.to - z.from) * sc, cx = px(z.from) + w / 2; return <g key={i}>
          <line x1={px(z.from) + 1} y1={yTop - 22} x2={px(z.to) - 1} y2={yTop - 22} stroke={INK} />
          <line x1={px(z.from) + 1} y1={yTop - 26} x2={px(z.from) + 1} y2={yTop - 18} stroke={INK} />
          <line x1={px(z.to) - 1} y1={yTop - 26} x2={px(z.to) - 1} y2={yTop - 18} stroke={INK} />
          {w >= 34 && <text x={cx} y={yTop - 28} textAnchor="middle" fontSize="11" fontWeight="700" fill={z.s > 0 ? "#a83215" : "#68705f"}>{z.s > 0 ? `@${z.s % 1 ? z.s.toFixed(1) : z.s}″` : "s/e"}</text>}</g>; })}
        <line x1={X0} y1={yBot + 94} x2={X1} y2={yBot + 94} stroke="#68705f" />
        {[0, ...res.zones.map((z) => z.to)].map((x, i, arr) => { const prev = i > 0 ? px(arr[i - 1]) : -100, show = px(x) - prev >= 28 || i === arr.length - 1 || i === 0; return <g key={i}>
          <line x1={px(x)} y1={yBot + 90} x2={px(x)} y2={yBot + 98} stroke="#68705f" />
          {show && <text x={px(x)} y={yBot + 110} textAnchor="middle" fontSize="10" fill="#51574b" fontFamily="IBM Plex Mono, monospace">{x.toFixed(2)}</text>}</g>; })}
        <text x={X1 + 8} y={yBot + 98} fontSize="10" fill="#68705f">ft</text>
        <g fontSize="10" fontWeight="700"><line x1={X0 + 4} y1={yBot + 126} x2={X0 + 34} y2={yBot + 126} stroke={INK} strokeWidth="3" /><text x={X0 + 40} y={yBot + 129} fill={INK}>Rectos</text>
          <line x1={X0 + 100} y1={yBot + 126} x2={X0 + 130} y2={yBot + 126} stroke="#2b6cb0" strokeWidth="3" /><text x={X0 + 136} y={yBot + 129} fill="#2b6cb0">Harpeados</text>
          <line x1={X0 + 220} y1={yBot + 120} x2={X0 + 220} y2={yBot + 132} stroke="#b83414" /><text x={X0 + 228} y={yBot + 129} fill="#a83215">Estribos {bar ? bar.label.split(" ")[0] : inp.stirrupBar}</text></g>
      </svg>
    </div>
  </div>;
}

/** Posición crítica del camión o tándem HL-93 para el momento a mitad de luz */
export function TruckDiagram({ inp, res }: { inp: AashtoInputs; res: AashtoResult }) {
  const L = inp.L, X0 = 70, X1 = 930, sc = (X1 - X0) / L, px = (a: number) => X0 + a * sc, y = 190;
  const t = res.truckMid;
  const On = t.axles.filter((a) => a.pos >= -1e-6 && a.pos <= L + 1e-6);
  return <div className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe2d7] px-4 py-4">
      <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">Carga viva HL-93 · posición crítica a mitad de luz</h3>
        <p className="mt-1 text-[10px] text-slate-500">{t.name}{t.axles.length === 3 ? ` con separación variable de ${f2(t.v, 0)} ft` : ""} + carril 0.64 kip/ft. Por carril, sin factor de distribución.</p></div>
      <div className="flex flex-wrap gap-1.5"><Badge tone="red">M vehículo = {f2(t.M, 1)} kip·ft</Badge><Badge tone="blue">M × (1+IM) + carril = {f2((1 + inp.IM / 100) * t.M + (0.64 * L * L) / 8, 1)} kip·ft</Badge></div>
    </div>
    <div className="scroll-thin overflow-x-auto p-4">
      <svg viewBox="0 0 1000 340" className="w-full min-w-[760px]" role="img" aria-label="Posición crítica del camión de diseño">
        
        {/* carril */}
        <rect x={X0} y={y - 70} width={X1 - X0} height={18} fill="#c7f36b" opacity={0.35} stroke="#718e31" />
        {Array.from({ length: 26 }, (_, i) => X0 + ((X1 - X0) * (i + 0.5)) / 26).map((x) => <g key={x}><line x1={x} y1={y - 52} x2={x} y2={y - 26} stroke="#718e31" strokeWidth="1" /><polygon points={`${x},${y - 20} ${x - 3.5},${y - 28} ${x + 3.5},${y - 28}`} fill="#718e31" /></g>)}
        <text x={X1} y={y - 76} textAnchor="end" fontSize="10" fill="#455c18" fontWeight="700">CARRIL 0.64 kip/ft</text>
        {/* viga */}
        <line x1={X0} y1={y} x2={X1} y2={y} stroke={INK} strokeWidth="12" />
        <polygon points={`${X0},${y + 6} ${X0 - 18},${y + 34} ${X0 + 18},${y + 34}`} fill={INK} /><polygon points={`${X1},${y + 6} ${X1 - 18},${y + 34} ${X1 + 18},${y + 34}`} fill={INK} />
        <line x1={px(L / 2)} y1={y - 90} x2={px(L / 2)} y2={y + 50} stroke="#617c25" strokeWidth="1.5" strokeDasharray="10 4 2 4" />
        <text x={px(L / 2)} y={y + 66} textAnchor="middle" fontSize="10" fill="#455c18" fontWeight="700">CL · SECCIÓN DE MOMENTO MÁXIMO</text>
        {/* ejes */}
        {On.map((a, i) => <g key={i}>
          <line x1={px(a.pos)} y1={y - 150} x2={px(a.pos)} y2={y - 26} stroke="#ff6038" strokeWidth="3" /><polygon points={`${px(a.pos)},${y - 10} ${px(a.pos) - 8},${y - 28} ${px(a.pos) + 8},${y - 28}`} fill="#ff6038" />
          <text x={px(a.pos)} y={y - 156} textAnchor="middle" fontSize="11" fontWeight="800" fill="#a83215">{a.P} kip</text></g>)}
        {On.length > 1 && On.slice(1).map((a, i) => { const b = On[i]; return <g key={i}>
          <line x1={px(b.pos)} y1={y - 120} x2={px(a.pos)} y2={y - 120} stroke="#68705f" /><text x={(px(a.pos) + px(b.pos)) / 2} y={y - 124} textAnchor="middle" fontSize="9" fill="#51574b" fontFamily="IBM Plex Mono, monospace">{f2(a.pos - b.pos, 0)} ft</text></g>; })}
        {/* cotas */}
        <line x1={X0} y1={y + 96} x2={X1} y2={y + 96} stroke="#68705f" />
        <line x1={X0} y1={y + 92} x2={X0} y2={y + 100} stroke="#68705f" /><line x1={X1} y1={y + 92} x2={X1} y2={y + 100} stroke="#68705f" />
        <text x={(X0 + X1) / 2} y={y + 112} textAnchor="middle" fontSize="10" fill="#51574b" fontFamily="IBM Plex Mono, monospace">L = {f2(L, 2)} ft</text>
        {On.length > 0 && <text x={px(On[0].pos)} y={y + 28} textAnchor="middle" fontSize="9" fill="#51574b" fontFamily="IBM Plex Mono, monospace">x = {f2(On[0].pos, 1)} ft</text>}
        {t.axles.length - On.length > 0 && <text x={X1} y={y + 130} textAnchor="end" fontSize="9" fill="#68705f">{t.axles.length - On.length} eje(s) fuera de la luz</text>}
      </svg>
    </div>
  </div>;
}
