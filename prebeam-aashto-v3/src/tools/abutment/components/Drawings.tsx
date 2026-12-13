import type { AbutmentInput, AbutmentResult } from "../engine/abutment";

interface Layers { dims: boolean; loads: boolean; pressure: boolean; soil: boolean }
export const DEFAULT_LAYERS: Layers = { dims: true, loads: true, pressure: true, soil: true };

const drawingClass = "mx-auto block h-auto w-full rounded-lg border border-slate-200 bg-white md:max-h-[min(60vh,25rem)] md:max-w-[34rem]";
const figureClass = "grid items-center gap-4 md:grid-cols-[minmax(0,3fr)_minmax(10rem,2fr)]";

const S = 62; // px por metro

function useFrame(i: AbutmentInput, extraRight = 3) {
  const tanB = Math.tan((i.beta * Math.PI) / 180);
  const xmin = -1.7;
  const xmax = i.B + extraRight;
  const ymin = -2.5;
  const ymax = Math.max(i.hf + i.hs + 1.9, i.yBR + 0.6) + Math.max(0, (xmax - i.Lt - i.tBot) * tanB);
  const X = (x: number) => (x - xmin) * S;
  const Y = (y: number) => (ymax - y) * S;
  return { X, Y, W: (xmax - xmin) * S, H: (ymax - ymin) * S, xmax, xmin, tanB };
}

function Arrow({ x1, y1, x2, y2, color = "#b91c1c", w = 2 }: { x1: number; y1: number; x2: number; y2: number; color?: string; w?: number }) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const L = 9;
  const p = (a: number) => `${x2 - L * Math.cos(ang + a)},${y2 - L * Math.sin(ang + a)}`;
  return (
    <g stroke={color} fill={color} strokeWidth={w}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <polygon points={`${x2},${y2} ${p(0.4)} ${p(-0.4)}`} stroke="none" />
    </g>
  );
}

function Dim({ x1, y1, x2, y2, label, off = 0, side = "h" }: { x1: number; y1: number; x2: number; y2: number; label: string; off?: number; side?: "h" | "v" }) {
  const tick = 5;
  if (side === "h") {
    const y = y1 + off;
    return (
      <g stroke="#0f172a" strokeWidth={1} fill="#0f172a">
        <line x1={x1} y1={y1} x2={x1} y2={y + (off > 0 ? 4 : -4)} strokeOpacity={0.35} />
        <line x1={x2} y1={y2} x2={x2} y2={y + (off > 0 ? 4 : -4)} strokeOpacity={0.35} />
        <line x1={x1} y1={y} x2={x2} y2={y} />
        <line x1={x1 - tick} y1={y + tick} x2={x1 + tick} y2={y - tick} />
        <line x1={x2 - tick} y1={y + tick} x2={x2 + tick} y2={y - tick} />
        <text x={(x1 + x2) / 2} y={y - 5} textAnchor="middle" fontSize={11} fontFamily="ui-monospace,monospace" stroke="none">{label}</text>
      </g>
    );
  }
  const x = x1 + off;
  return (
    <g stroke="#0f172a" strokeWidth={1} fill="#0f172a">
      <line x1={x1} y1={y1} x2={x + (off > 0 ? 4 : -4)} y2={y1} strokeOpacity={0.35} />
      <line x1={x2} y1={y2} x2={x + (off > 0 ? 4 : -4)} y2={y2} strokeOpacity={0.35} />
      <line x1={x} y1={y1} x2={x} y2={y2} />
      <line x1={x - tick} y1={y1 + tick} x2={x + tick} y2={y1 - tick} />
      <line x1={x - tick} y1={y2 + tick} x2={x + tick} y2={y2 - tick} />
      <text x={x + (off > 0 ? 6 : -6)} y={(y1 + y2) / 2} textAnchor={off > 0 ? "start" : "end"} dominantBaseline="middle" fontSize={11} fontFamily="ui-monospace,monospace" stroke="none">{label}</text>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Alzado con cotas, relleno, cargas y presiones                       */
/* ------------------------------------------------------------------ */
export function AbutmentDrawing({ input: i, result: r, comboId, layers }: { input: AbutmentInput; result: AbutmentResult; comboId: string; layers: Layers }) {
  const { X, Y, W, H, xmax, xmin, tanB } = useFrame(i);
  const xs = i.Lt + i.tBot;
  const top = i.hf + i.hs;
  const combo = r.combos.find((c) => c.def.id === comboId) ?? r.combos[0];
  const poly = (pts: [number, number][]) => pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
  const stem: [number, number][] = [[i.Lt, i.hf], [xs, i.hf], [xs, top], [xs - i.tTop, top]];
  const slopeY = (x: number) => top + Math.max(0, x - xs) * tanB;
  const qMax = Math.max(...combo.profile.map((p) => p.q), 1);
  const qScale = 1.05 / qMax; // m por kPa
  const pr = combo.profile;
  const bx = i.xb;
  const scale = 0.012; // m por kN para flechas
  const fl = (v: number) => Math.max(0.5, Math.min(1.5, v * scale));

  return (
    <figure className={figureClass}>
    <svg viewBox={`0 0 ${W} ${H}`} className={drawingClass} role="img" aria-label="Alzado del estribo">
      <defs>
        <pattern id="soil" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="8" height="8" fill="#f3e8cf" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#c9a96a" strokeWidth="1.2" />
        </pattern>
        <pattern id="rock" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#e5e7eb" />
          <circle cx="3" cy="3" r="1" fill="#9ca3af" /><circle cx="8" cy="7" r="1" fill="#9ca3af" />
        </pattern>
      </defs>
      {/* Suelo de fundación */}
      {layers.soil && <rect x={X(xmin)} y={Y(0)} width={X(xmax) - X(xmin)} height={0.5 * S} fill="url(#rock)" />}
      {/* Relleno posterior */}
      {layers.soil && <polygon points={poly([[xs, i.hf], [xmax, i.hf], [xmax, slopeY(xmax)], [xs, top]])} fill="url(#soil)" stroke="#a8864a" strokeWidth={1} />}
      {/* Relleno frontal */}
      {layers.soil && i.Df > 0 && (
        <polygon points={poly([[xmin, i.hf], [i.Lt, i.hf], [i.Lt + ((i.tBot - i.tTop) * i.Df) / i.hs, i.hf + i.Df], [xmin, i.hf + i.Df]])} fill="url(#soil)" stroke="#a8864a" strokeWidth={1} />
      )}
      {/* Concreto */}
      <rect x={X(0)} y={Y(i.hf)} width={i.B * S} height={i.hf * S} fill="#cbd5e1" stroke="#0f172a" strokeWidth={1.8} />
      <polygon points={poly(stem)} fill="#cbd5e1" stroke="#0f172a" strokeWidth={1.8} />
      <line x1={X(i.Lt)} y1={Y(i.hf)} x2={X(xs)} y2={Y(i.hf)} stroke="#cbd5e1" strokeWidth={2.2} />
      {/* Superestructura y apoyo */}
      <rect x={X(bx - 0.9)} y={Y(top + 0.45)} width={1.8 * S} height={0.45 * S} fill="#94a3b8" stroke="#0f172a" strokeWidth={1.2} />
      <rect x={X(bx - 0.25)} y={Y(top + 0.05)} width={0.5 * S} height={0.05 * S} fill="#0f172a" />
      <text x={X(bx)} y={Y(top + 0.2)} textAnchor="middle" fontSize={10} fill="#0f172a">viga</text>
      {/* Presión bajo la zapata */}
      {layers.pressure && (
        <g>
          <polygon points={`${X(0)},${Y(0)} ${pr.map((p) => `${X(p.x)},${Y(-p.q * qScale)}`).join(" ")} ${X(i.B)},${Y(0)}`} fill="#38bdf8" fillOpacity={0.45} stroke="#0369a1" strokeWidth={1.4} />
          <text x={X(0)} y={Y(-pr[0].q * qScale) + 14} fontSize={11} fill="#075985" fontFamily="ui-monospace,monospace">{combo.qmax >= pr[0].q - 1e-6 && pr[0].q > 0 ? `${pr[0].q.toFixed(0)} kPa` : ""}</text>
          <text x={X(i.B)} y={Y(-pr[pr.length - 1].q * qScale) + 14} textAnchor="end" fontSize={11} fill="#075985" fontFamily="ui-monospace,monospace">{pr[pr.length - 1].q > 0 ? `${pr[pr.length - 1].q.toFixed(0)} kPa` : ""}</text>
        </g>
      )}
      {/* Cargas */}
      {layers.loads && (
        <g>
          {/* vertical superestructura */}
          <Arrow x1={X(bx)} y1={Y(top + 0.45 + fl(i.DCsup + i.DWsup + i.LLsup))} x2={X(bx)} y2={Y(top + 0.45)} color="#1d4ed8" w={2.4} />
          <text x={X(bx) + 6} y={Y(top + 0.5 + fl(i.DCsup + i.DWsup + i.LLsup) * 0.6)} fontSize={11} fill="#1d4ed8" fontFamily="ui-monospace,monospace">DC+DW+LL</text>
          {/* frenado */}
          {i.BR > 0 && (
            <>
              <Arrow x1={X(bx + 1.6)} y1={Y(i.yBR)} x2={X(bx + 0.9)} y2={Y(i.yBR)} color="#7c3aed" />
              <text x={X(bx + 1.65)} y={Y(i.yBR) + 4} fontSize={11} fill="#7c3aed" fontFamily="ui-monospace,monospace">BR</text>
            </>
          )}
          {/* empuje activo */}
          <polygon points={poly([[i.B, 0], [i.B, r.Hp], [i.B + Math.min(1.6, (r.Ph / r.Hp) * 0.04 * 6 + 0.3), 0]])} fill="#ef4444" fillOpacity={0.15} stroke="#b91c1c" strokeDasharray="4 3" />
          <Arrow x1={X(i.B + 1.7)} y1={Y(r.Hp / 3)} x2={X(i.B + 0.05)} y2={Y(r.Hp / 3)} color="#b91c1c" w={2.4} />
          <text x={X(i.B + 0.25)} y={Y(r.Hp / 3) - 7} fontSize={11} fill="#b91c1c" fontFamily="ui-monospace,monospace">Ph</text>
          {i.useLS && r.heq > 0 && (
            <>
              <Arrow x1={X(i.B + 1.7)} y1={Y(r.Hp / 2)} x2={X(i.B + 0.05)} y2={Y(r.Hp / 2)} color="#ea580c" />
              <text x={X(i.B + 0.25)} y={Y(r.Hp / 2) - 6} fontSize={11} fill="#ea580c" fontFamily="ui-monospace,monospace">LS</text>
            </>
          )}
          {/* resultante */}
          {combo.V > 0 && (
            <g>
              <Arrow x1={X(combo.xbar)} y1={Y(-0.6)} x2={X(combo.xbar)} y2={Y(0.02)} color="#047857" />
              <circle cx={X(combo.xbar)} cy={Y(0)} r={4} fill="#047857" />
              <text x={X(combo.xbar)} y={Y(-1.35)} textAnchor="middle" fontSize={11} fill="#047857" fontFamily="ui-monospace,monospace">R</text>
            </g>
          )}
        </g>
      )}
      {/* Cotas */}
      {layers.dims && (
        <g>
          <Dim x1={X(0)} y1={Y(0)} x2={X(i.B)} y2={Y(0)} label={`B = ${i.B.toFixed(2)}`} off={2.05 * S} />
          <Dim x1={X(0)} y1={Y(0)} x2={X(i.Lt)} y2={Y(0)} label={`Lt = ${i.Lt.toFixed(2)}`} off={1.65 * S} />
          <Dim x1={X(i.Lt)} y1={Y(0)} x2={X(xs)} y2={Y(0)} label={`t = ${i.tBot.toFixed(2)}`} off={1.65 * S} />
          <Dim x1={X(xs)} y1={Y(0)} x2={X(i.B)} y2={Y(0)} label={`Lh = ${r.Lh.toFixed(2)}`} off={1.65 * S} />
          <Dim x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(i.hf)} label={`hf = ${i.hf.toFixed(2)}`} off={-0.12 * S} side="v" />
          <Dim x1={X(xs - i.tTop)} y1={Y(i.hf)} x2={X(xs - i.tTop)} y2={Y(top)} label={`hs = ${i.hs.toFixed(2)}`} off={-0.4 * S} side="v" />
          <Dim x1={X(xs - i.tTop)} y1={Y(top)} x2={X(xs)} y2={Y(top)} label={`tt = ${i.tTop.toFixed(2)}`} off={-(0.62) * S - 0} />
          {i.Df > 0 && <Dim x1={X(xmin)} y1={Y(i.hf)} x2={X(xmin)} y2={Y(i.hf + i.Df)} label={`Df = ${i.Df.toFixed(2)}`} off={0.1 * S} side="v" />}
        </g>
      )}
    </svg>
    <figcaption className="space-y-2 text-sm leading-relaxed">
      <strong>{combo.def.name}</strong>
      <p>Alzado por metro de ancho · m, kN, kPa</p>
      {layers.loads && <dl className="space-y-1">
        <div><dt className="inline font-semibold text-blue-700">DC + DW + LL</dt> · <dd className="inline">{(i.DCsup+i.DWsup+i.LLsup).toFixed(0)} kN/m</dd></div>
        {i.BR>0 && <div><dt className="inline font-semibold text-violet-700">BR</dt> · <dd className="inline">{i.BR.toFixed(0)} kN/m</dd></div>}
        <div><dt className="inline font-semibold text-red-700">Ph</dt> · <dd className="inline">{r.Ph.toFixed(1)} kN/m</dd></div>
        {i.useLS && r.heq>0 && <div><dt className="inline font-semibold text-orange-800">LS</dt> · <dd className="inline">h equivalente = {r.heq.toFixed(2)} m</dd></div>}
        {combo.V>0 && <div><dt className="inline font-semibold text-emerald-800">Resultante</dt> · <dd className="inline">x̄ = {combo.xbar.toFixed(2)} m · e = {combo.e.toFixed(2)} m</dd></div>}
      </dl>}
    </figcaption>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Esquema de armado                                                   */
/* ------------------------------------------------------------------ */
export function RebarDrawing({ input: i, result: r }: { input: AbutmentInput; result: AbutmentResult }) {
  const { X, Y } = useFrame(i, 1.2);
  const xs = i.Lt + i.tBot;
  const top = i.hf + i.hs;
  const poly = (pts: [number, number][]) => pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
  const cs = i.coverStem;
  const cf = i.coverFoot;
  const bar = "#b45309";
  const hook = Math.max(0.4, r.stem.ldb / 1000 * 0.4);
  const frontX = (y: number) => i.Lt + ((i.tBot - i.tTop) * (y - i.hf)) / i.hs;
  return (
    <figure className={figureClass}>
    <svg viewBox={`${X(Math.min(0,xs-cs-hook-0.3))-16} ${Y(top)-16} ${(i.B-Math.min(0,xs-cs-hook-0.3))*S+32} ${top*S+32}`} className={drawingClass} role="img" aria-label="Esquema de armado">
      <rect x={X(0)} y={Y(i.hf)} width={i.B * S} height={i.hf * S} fill="#f1f5f9" stroke="#0f172a" strokeWidth={1.8} />
      <polygon points={poly([[i.Lt, i.hf], [xs, i.hf], [xs, top], [xs - i.tTop, top]])} fill="#f1f5f9" stroke="#0f172a" strokeWidth={1.8} />
      <line x1={X(i.Lt)} y1={Y(i.hf)} x2={X(xs)} y2={Y(i.hf)} stroke="#f1f5f9" strokeWidth={2.4} />
      {/* Vástago: cara posterior (principal) con gancho hacia la puntera */}
      <polyline points={poly([[xs - cs, top - cs], [xs - cs, cf], [xs - cs - hook - 0.3, cf]])} fill="none" stroke={bar} strokeWidth={3.2} />
      {/* Vástago: cara frontal (temperatura/retracción) */}
      <polyline points={poly([[frontX(top) + cs, top - cs], [frontX(i.hf) + cs + 0.02, i.hf + 0.0], [frontX(i.hf) + cs + 0.02, i.hf - 0.35]])} fill="none" stroke="#0f766e" strokeWidth={2.4} strokeDasharray="6 3" />
      {/* Talón: acero superior */}
      <polyline points={poly([[xs - 0.45, i.hf - cf], [i.B - cf, i.hf - cf], [i.B - cf, i.hf - cf - 0.25]])} fill="none" stroke={bar} strokeWidth={3.2} />
      {/* Puntera: acero inferior */}
      <polyline points={poly([[cf, cf + 0.25], [cf, cf], [xs + 0.3, cf]])} fill="none" stroke={bar} strokeWidth={3.2} />
    </svg>
    <figcaption className="space-y-3 text-sm leading-relaxed">
      <dl className="space-y-2">
        <div><dt className="font-bold text-amber-800">Vástago · cara posterior</dt><dd>Ø{r.stem.db} @ {(r.stem.s/1000).toFixed(3)} m<br/>As provisto {r.stem.AsProv.toFixed(0)} mm²/m · requerido {r.stem.AsReq.toFixed(0)} mm²/m</dd></div>
        <div><dt className="font-bold text-teal-800">Cara frontal · línea discontinua</dt><dd>As,temp = {r.stem.AsTemp.toFixed(0)} mm²/m<br/>Horizontal en ambas caras</dd></div>
        <div><dt className="font-bold">Talón · superior</dt><dd>Ø{r.heel.db} @ {(r.heel.s/1000).toFixed(3)} m</dd></div>
        {i.Lt>0 && <div><dt className="font-bold">Puntera · inferior</dt><dd>Ø{r.toe.db} @ {(r.toe.s/1000).toFixed(3)} m</dd></div>}
      </dl>
      <p className="text-xs text-slate-600">Esquema indicativo · ld,b ≈ {r.stem.ldb.toFixed(0)} mm en el vástago. Gancho de 90° hacia la puntera. Recubrimientos según los datos de entrada.</p>
    </figcaption>
    </figure>
  );
}
