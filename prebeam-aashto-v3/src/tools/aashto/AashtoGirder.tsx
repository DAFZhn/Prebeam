import { Badge, ActionButton } from "../../components/ui";
import { CUSTOM_SECTION, type AashtoInputs, type AashtoResult } from "./engine";
import type { Extras } from "./extras";
import { f2 } from "./format";

const INK = "#111310", DIM = "#51574b";

/**
 * Gráfico de dimensiones de la viga (equivalente al gráfico de la hoja de Excel):
 * sección simple con sus cotas y centroide, y sección compuesta con losa, acartelamiento y ancho efectivo.
 */
export function GirderSectionChart({ inp, res, ex, set }: { inp: AashtoInputs; res: AashtoResult; ex: Extras; set: (p: Partial<AashtoInputs>) => void }) {
  const g = ex.geom;
  if (!g.ok) {
    return <div className="card overflow-hidden">
      <div className="border-b border-[#dfe2d7] px-4 py-4"><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">Dimensiones de la viga y sección compuesta</h3></div>
      <div className="space-y-2 p-4 text-xs text-slate-600">
        <p>Para dibujar la sección con sus cotas, complete las dimensiones de la viga (h, bt, bb, bw, hb, hp y los chaflanes) en el panel «Viga prefabricada».</p>
        <ul className="list-disc space-y-1 pl-5 text-[11px] text-[#a83215]">{g.errors.map((e) => <li key={e}>{e}</li>)}</ul>
      </div>
    </div>;
  }
  const H = res.H, s = 330 / H;
  const yBot = 372;
  const Y = (y: number) => yBot - y * s;
  const cx1 = 235, cx2 = 735;
  const poly = (cx: number) => {
    const R = g.half.map(([x, y]) => [cx + x * s, Y(y)] as const);
    const Lp = [...g.half].reverse().map(([x, y]) => [cx - x * s, Y(y)] as const);
    return [...R, ...Lp].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  };
  const wMax = Math.max(inp.bt, inp.bb);
  const xr = cx1 + (wMax / 2) * s + 26;           // columna de cotas verticales (derecha)
  const xl = cx1 - (wMax / 2) * s - 26;           // cota de altura total (izquierda)
  const levels = [0, inp.hb, inp.hb + inp.gB, inp.h - inp.hp - inp.gT, inp.h - inp.hp, inp.h];
  const labels = ["hb", "chaflán", "alma recta", "chaflán", "hp"];
  const values = [inp.hb, inp.gB, g.webStraight, inp.gT, inp.hp];
  const bEff = res.sec.bEff;
  const haunchY = inp.h + inp.haunch, slabY = H;
  const match = ex.geomMatch;
  const diffA = match ? Math.abs(match.A - inp.Ag) / Math.max(inp.Ag, 1) : 0;
  const diffI = match ? Math.abs(match.I - inp.Ig) / Math.max(inp.Ig, 1) : 0;
  const same = match ? diffA < 0.005 && diffI < 0.01 : false;
  const custom = inp.section === CUSTOM_SECTION;
  const strandsAt = (y: number, n: number, color: string, shape: "c" | "s" = "c") => {
    const k = Math.max(1, Math.min(n, 9));
    const span = Math.min(inp.bb, inp.bt) * 0.5 * s;
    return Array.from({ length: k }, (_, i) => {
      const x = cx1 + (k === 1 ? 0 : -span / 2 + (span * i) / (k - 1));
      return shape === "c" ? <circle key={`${y}-${i}`} cx={x} cy={Y(y)} r={3.2} fill={color} stroke={INK} strokeWidth={0.6} /> : <rect key={`${y}-${i}`} x={x - 3} y={Y(y) - 3} width={6} height={6} fill={color} stroke={INK} strokeWidth={0.6} />;
    });
  };
  const apply = () => set({ Ag: +g.A.toFixed(3), Ig: +g.I.toFixed(1), yb: +g.yb.toFixed(4), section: CUSTOM_SECTION });
  const tick = (x1: number, y1: number, x2: number, y2: number) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={DIM} strokeWidth={0.8} />;
  const dimV = (x: number, y0: number, y1: number, text: string, side: "l" | "r") => {
    const ym = (y0 + y1) / 2, d = Math.abs(y1 - y0);
    return <g key={`${x}-${y0}-${y1}`}>{tick(x, y0, x, y1)}{tick(x - 4, y0, x + 4, y0)}{tick(x - 4, y1, x + 4, y1)}
      {d > 11 && <text x={side === "r" ? x + 7 : x - 7} y={ym + 3} fontSize="9" fill={DIM} textAnchor={side === "r" ? "start" : "end"} fontFamily="IBM Plex Mono, monospace">{text}</text>}</g>;
  };
  const dimH = (xa: number, xb: number, y: number, text: string, above = false) => <g key={`${xa}-${y}`}>{tick(xa, y, xb, y)}{tick(xa, y - 4, xa, y + 4)}{tick(xb, y - 4, xb, y + 4)}
    <text x={(xa + xb) / 2} y={above ? y - 6 : y + 14} fontSize="9.5" textAnchor="middle" fill={DIM} fontFamily="IBM Plex Mono, monospace">{text}</text></g>;
  const ybcY = Y(res.sec.ybc);
  const slabW = bEff * s;

  return <div className="card overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfe2d7] px-4 py-4">
      <div><h3 className="text-xs font-extrabold uppercase tracking-[.05em]">Dimensiones de la viga y sección compuesta</h3>
        <p className="mt-1 text-[10px] text-slate-500">Izquierda: sección simple con cotas (in), centroide y acero. Derecha: sección compuesta con acartelamiento y ancho efectivo de la losa (viga {res.kind === "int" ? "interior" : "exterior"}).</p></div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={custom ? "blue" : "amber"}>{custom ? "Sección personalizada" : "Esquemática (sección estándar)"}</Badge>
        <Badge tone={same ? "green" : "slate"}>Ag {f2(g.A, 1)} · Ig {f2(g.I, 0)} · yb {f2(g.yb, 2)}</Badge>
      </div>
    </div>
    <div className="scroll-thin overflow-x-auto p-4">
      <svg viewBox="0 0 1000 470" className="w-full min-w-[760px]" role="img" aria-label="Dimensiones de la viga prefabricada y de la sección compuesta">
        <defs><pattern id="aa-hatch-g" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#a8ad9e" /></pattern></defs>
        <text x={cx1} y={22} textAnchor="middle" fontSize="10" fontWeight="800" fill={INK}>SECCIÓN SIMPLE</text>
        <text x={cx2} y={22} textAnchor="middle" fontSize="10" fontWeight="800" fill={INK}>SECCIÓN COMPUESTA</text>

        {/* viga simple */}
        <polygon points={poly(cx1)} fill="#f4f5ee" stroke={INK} strokeWidth={1.8} />
        <line x1={cx1 - (wMax / 2) * s - 12} y1={Y(g.yb)} x2={cx1 + (wMax / 2) * s + 12} y2={Y(g.yb)} stroke="#d3a509" strokeWidth={1.4} strokeDasharray="6 3" />
        <text x={cx1 + (wMax / 2) * s + 14} y={Y(g.yb) + 3} fontSize="9" fill="#765b08" fontWeight="700" fontFamily="IBM Plex Mono, monospace">ȳb = {f2(g.yb, 2)}</text>
        {inp.sQty > 0 && strandsAt(inp.sY, inp.sQty, INK)}
        {inp.hQty > 0 && strandsAt(inp.hYMid, inp.hQty, "#2b6cb0")}
        {inp.As > 0 && strandsAt(inp.ys, 3, "#ff6038", "s")}
        {dimV(xl, Y(0), Y(inp.h), `h = ${f2(inp.h, 2)}`, "l")}
        {levels.slice(0, -1).map((lv, i) => dimV(xr, Y(lv), Y(levels[i + 1]), `${labels[i]} ${f2(values[i], 2)}`, "r"))}
        {dimH(cx1 - (inp.bt / 2) * s, cx1 + (inp.bt / 2) * s, Y(inp.h) - 10, `bt = ${f2(inp.bt, 2)}`, true)}
        {dimH(cx1 - (inp.bw / 2) * s, cx1 + (inp.bw / 2) * s, Y(inp.hb + inp.gB + g.webStraight / 2), `bw = ${f2(inp.bw, 2)}`, true)}
        {dimH(cx1 - (inp.bb / 2) * s, cx1 + (inp.bb / 2) * s, Y(0) + 18, `bb = ${f2(inp.bb, 2)}`)}

        {/* viga compuesta */}
        <rect x={cx2 - slabW / 2} y={Y(slabY)} width={slabW} height={(slabY - haunchY) * s} fill="url(#aa-hatch-g)" stroke={INK} strokeWidth={1.4} />
        <rect x={cx2 - slabW / 2} y={Y(slabY)} width={slabW} height={(slabY - haunchY) * s} fill="#e5e8dc" opacity={0.55} />
        {inp.haunch > 0 && <rect x={cx2 - (inp.bt / 2) * s} y={Y(haunchY)} width={inp.bt * s} height={inp.haunch * s} fill="#c8cbbf" stroke={INK} strokeWidth={0.8} />}
        <polygon points={poly(cx2)} fill="#f4f5ee" stroke={INK} strokeWidth={1.8} />
        <line x1={cx2 - slabW / 2 - 14} y1={ybcY} x2={cx2 + slabW / 2 + 14} y2={ybcY} stroke="#d3a509" strokeWidth={1.4} strokeDasharray="6 3" />
        <text x={cx2 + slabW / 2 + 16} y={ybcY + 3} fontSize="9" fill="#765b08" fontWeight="700" fontFamily="IBM Plex Mono, monospace">ȳbc = {f2(res.sec.ybc, 2)}</text>
        {dimV(cx2 - slabW / 2 - 30, Y(0), Y(H), `H = ${f2(H, 2)}`, "l")}
        {dimV(cx2 + slabW / 2 + 30, Y(haunchY), Y(slabY), `ts = ${f2(inp.ts, 2)}`, "r")}
        {inp.haunch > 0 && dimV(cx2 + (inp.bt / 2) * s + 24, Y(inp.h), Y(haunchY), `${f2(inp.haunch, 1)}`, "r")}
        {dimH(cx2 - slabW / 2, cx2 + slabW / 2, Y(slabY) - 10, `b ef. = ${f2(bEff, 2)} in (b transf. = ${f2(res.sec.bTr, 1)})`, true)}
        <line x1={cx2 - (wMax / 2) * s - 6} y1={Y(0) + 26} x2={cx2 + (wMax / 2) * s + 6} y2={Y(0) + 26} stroke="transparent" />

        {/* leyenda */}
        <g fontSize="10" fontWeight="700">
          <circle cx={60} cy={448} r={3.4} fill={INK} stroke={INK} /><text x={70} y={451} fill={INK}>Torones rectos</text>
          <circle cx={190} cy={448} r={3.4} fill="#2b6cb0" stroke={INK} strokeWidth={0.6} /><text x={200} y={451} fill="#2b6cb0">Torones harpeados (centro de luz)</text>
          <rect x={418} y={445} width={6} height={6} fill="#ff6038" stroke={INK} strokeWidth={0.6} /><text x={430} y={451} fill="#a83215">Acero pasivo</text>
          <line x1={528} y1={448} x2={560} y2={448} stroke="#d3a509" strokeWidth={1.4} strokeDasharray="6 3" /><text x={566} y={451} fill="#765b08">Centroide</text>
        </g>
      </svg>
    </div>
    <div className="grid gap-px border-t border-[#dfe2d7] bg-[#dfe2d7] text-[11px] sm:grid-cols-[1fr_auto]">
      <div className="bg-[#f4f5ee] px-4 py-3">
        <div className="mb-1 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#455c18]">Propiedades calculadas desde las dimensiones</div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono sm:grid-cols-4">
          <span>Ag = {f2(g.A, 2)} in²</span><span>Ig = {f2(g.I, 0)} in⁴</span><span>yb = {f2(g.yb, 2)} in</span><span>yt = {f2(g.yt, 2)} in</span>
        </div>
        <div className="mt-2 text-[10px] text-slate-500">
          {g.pieces.map((p) => `${p.name.split(" · ")[0]} ${f2(p.area, 1)} in²`).join(" · ")} · A5 es el alma entre alas.
          {!same && <span className="ml-1 font-semibold text-[#765b08]">Difiere de los valores ingresados (Ag {f2(inp.Ag, 1)}, Ig {f2(inp.Ig, 0)}, yb {f2(inp.yb, 2)}).</span>}
        </div>
      </div>
      <div className="flex items-center bg-[#f4f5ee] px-4 py-3"><ActionButton onClick={apply} disabled={same && custom} title="Reemplaza Ag, Ig y yb por los valores calculados con las dimensiones">Usar estas propiedades</ActionButton></div>
    </div>
  </div>;
}
