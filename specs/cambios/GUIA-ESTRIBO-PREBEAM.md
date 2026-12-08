# Guía de construcción · Herramienta «Estribo de puente» para PreBeam

> Destinatario: desarrollador web que integrará el motor de cálculo del libro **ESTRIBO-N1 PUENTE.xlsx** en el repositorio `DAFZhn/Prebeam` (carpeta `prebeam-aashto-v3`, React + Vite + Tailwind, TypeScript).
> Autor del documento: ingeniería civil (estructuras / puentes). Idioma de la interfaz: español. Unidades internas: SI.

---

## 0. ⚠️ Aviso crítico: qué se pudo y qué no se pudo leer del Excel

El enlace compartido apunta a un archivo llamado **`~$ESTRIBO-N1 PUENTE.xlsx`** de **165 bytes**. Ese no es el libro: es el **archivo temporal de bloqueo** que Excel crea mientras el libro está abierto (solo contiene el nombre del usuario, «David Funez»). Por eso **no se pudo leer ninguna hoja, fórmula, celda ni gráfica del libro real**.

Consecuencias, dichas con claridad:

1. **Este documento no afirma haber reproducido «todo lo del Excel».** Lo que sí contiene es:
   - el motor de un **estribo de puente en voladizo según AASHTO LRFD** (lo que el nombre «ESTRIBO-N1 PUENTE» indica), ya **implementado y verificado** en este proyecto (`src/engine/abutment.ts`);
   - la arquitectura exacta para integrarlo en PreBeam (leída del repositorio real);
   - un **procedimiento de conciliación celda a celda** (sección 3) para cerrar cualquier diferencia con el libro.
2. **Lo primero que debe hacerse:** volver a compartir el `.xlsx` real (el que se ve en Drive con tamaño de cientos de KB, **sin** el prefijo `~$`) y ejecutar el script de la sección 3. Con su salida se completan las tablas «Hoja del Excel» de la sección 4.
3. Toda decisión marcada con **[CONFIRMAR]** es un supuesto de ingeniería razonable que debe contrastarse con el libro.

> Precedente en el repo: la herramienta de losa (`specs/cambios/losa-de-puente.md`) siguió justo este camino: «se conservan las fórmulas, unidades, vínculos externos y errores del documento». Aquí se aplica el mismo criterio: **el Excel manda**; si el motor y el Excel difieren, se documenta y se decide cuál es correcto.

---

## 1. Qué hace la herramienta (alcance funcional)

Análisis y diseño de un **estribo de concreto reforzado en voladizo** (vástago + zapata con puntera y talón) por metro de ancho:

| Bloque | Contenido |
|---|---|
| Datos | Proyecto, geometría, relleno, suelo de fundación, reacciones de la superestructura, sobrecarga, sismo, materiales |
| Presiones de tierra | Ka (Rankine / Coulomb), Kp (Rankine), Kae (Mononobe-Okabe), sobrecarga viva LS (h_eq AASHTO 3.11.6.4) |
| Cargas | DC, DW, EV, EH, LS (h y v), LL+IM, BR, EQ con brazos respecto a la punta |
| Combinaciones | Servicio I, Resistencia Ia/Ib, Evento Extremo I |
| Estabilidad | Excentricidad (volcamiento), deslizamiento, capacidad portante (trapezoidal y Meyerhof) |
| Estructural | Vástago, talón y puntera: flexión, acero mínimo, cortante, temperatura, fisuración, desarrollo |
| Salidas | Tablas, gráficas, dibujos SVG, memoria de cálculo, CSV, Excel, impresión |

---

## 2. Entregable de referencia ya construido (úselo como especificación ejecutable)

En este proyecto (sandbox) existe un prototipo funcional **que ya compila**:

```
src/engine/abutment.ts            ← motor puro (sin React). Es lo que se porta a PreBeam
src/components/Drawings.tsx       ← alzado con cotas/cargas/presiones + esquema de armado (SVG)
src/components/Charts.tsx         ← 8 gráficas (Recharts)
src/screens/InputScreen.tsx       ← pantalla de datos
src/screens/ResultScreens.tsx     ← Geometría, Cargas, Estabilidad, Diseño
src/screens/MemoryScreen.tsx      ← memoria de cálculo
scripts/check-engine.ts           ← verificación numérica (npx tsx scripts/check-engine.ts)
docs/GUIA-ESTRIBO-PREBEAM.md      ← este documento
```

**Regla de oro:** el motor es **determinista, puro y sin DOM**. Recibe `AbutmentInput`, devuelve `AbutmentResult | {errors}`. La UI nunca calcula; solo muestra (misma filosofía que PreBeam: «la interfaz se alimenta directamente de los motores; no utiliza resultados pregrabados»).

---

## 3. Paso 1 · Extraer el libro real (obligatorio antes de codificar)

Instale en una carpeta temporal fuera del repo: `npm i exceljs`. Guarde esto como `dump-workbook.mjs`:

```js
import ExcelJS from "exceljs";
import fs from "node:fs";
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(process.argv[2]);           // node dump-workbook.mjs "ESTRIBO-N1 PUENTE.xlsx"
const out = { sheets: [], definedNames: wb.definedNames?.model ?? [] };
wb.eachSheet((ws) => {
  const s = { name: ws.name, state: ws.state, dims: ws.dimensions?.model, merges: Object.keys(ws._merges ?? {}),
              images: ws.getImages().length, cells: [] };
  ws.eachRow({ includeEmpty: false }, (row) => row.eachCell({ includeEmpty: false }, (c) => {
    s.cells.push({ a: c.address, t: c.type, v: c.result ?? c.value?.result ?? c.value,
                   f: c.formula ?? c.value?.formula ?? null, nf: c.numFmt, fill: c.fill?.fgColor?.argb ?? null });
  }));
  out.sheets.push(s);
});
fs.writeFileSync("workbook-dump.json", JSON.stringify(out, null, 1));
console.log(out.sheets.map((s) => `${s.name}: ${s.cells.length} celdas, ${s.images} imágenes`).join("\n"));
```

Además, descomprima el `.xlsx` (es un ZIP) y revise `xl/charts/*.xml` y `xl/drawings/*.xml` para listar **gráficas** (tipo, series, rangos) y **dibujos** (formas/imágenes). Si hay macros (`.xlsm`, `vbaProject.bin`) o vínculos externos (`xl/externalLinks/`), documente cada uno (PreBeam los trata como entradas; ver `losa-de-puente.md`).

**Entregables de este paso** (guardar en `specs/cambios/estribo-puente-inventario.md`):

1. Lista de hojas con su propósito.
2. Por hoja: celdas de entrada (sin fórmula, fondo de color), celdas de salida (con fórmula), unidades.
3. Lista de gráficas y dibujos con su rango de datos.
4. **Tabla de conciliación** `Celda Excel ↔ Campo del motor ↔ Valor Excel ↔ Valor motor ↔ Δ%` (se llena en la sección 12).

---

## 4. Mapa de pantallas (a validar contra las hojas reales)

Un libro de estribo suele tener estas hojas. Cada una se vuelve una **sección** de `ToolFrame` (`nav`):

| # | Sección en la app | Hoja típica del Excel **[CONFIRMAR nombre]** | Contenido | Dibujo/Gráfica |
|---|---|---|---|---|
| 01 | Datos | «Datos» / «Entrada» | Todas las entradas | — |
| 02 | Geometría | «Geometría» / «Croquis» | Dimensiones, pesos propios | Alzado acotado (SVG) |
| 03 | Cargas | «Cargas» / «Empujes» | Ka, Pa, LS, reacciones, brazos | Diagrama de empuje |
| 04 | Combinaciones | «Combinaciones» | Matriz de factores, ΣV, ΣH, ΣM | Barras aporte de cada carga |
| 05 | Estabilidad | «Estabilidad» / «Volcamiento-Deslizamiento» | e, FS, deslizamiento, q | Presión bajo zapata |
| 06 | Vástago | «Pantalla» / «Muro» | Mu, Vu, As por estaciones | Diagramas M, V, As(z) |
| 07 | Zapata | «Zapata» / «Talón-Puntera» | Mu, Vu, As | Diagramas M, V del talón y puntera |
| 08 | Armado | «Armado» / «Despiece» | Ø@s, longitudes | Esquema de armado |
| 09 | Memoria | «Resumen» / «Memoria» | Texto + resultados | Impresión / Excel |

En el prototipo las pestañas son: **Datos · Geometría · Cargas · Estabilidad · Diseño · Gráficas · Memoria · Guía**. Reordene/renombre para que coincida con las hojas reales encontradas en el paso 3. **Si el libro tiene hojas que aquí no existen** (p. ej. aleros, losa de transición, pilotes, topes sísmicos, junta de dilatación, viga cabezal, neopreno), cree un módulo nuevo por hoja con la misma plantilla (sección 13) y regístrelo.

---

## 5. Integración en PreBeam (arquitectura real del repositorio)

Contratos leídos del repo (`prebeam-aashto-v3/src`):

- `tools/types.ts`: `ToolDef { id; label; group?; title; summary; Component }`.
- `tools/registry.ts`: arreglo `TOOLS` (`shear`, `continuous`, `aashto`, `bridgeDeck`, `bearing`). Hay que **añadir** la nueva herramienta.
- `components/`: `ToolFrame` (nav lateral + `aside`), `ToolActions`, `ChartFrame`, `Charts`, `InputPanel`, `Kpis`, `Memoria` (KaTeX), `ResultsTable`, `Toast`, `ui`.
- `lib/`: `history.ts` (`useHistory`: deshacer/rehacer + autoguardado), `excelCommon.ts` (`SheetBuilder`, `num`, `statusCell`), `xlsx.ts` (generador XLSX sin dependencias), `export.ts` (CSV).

### 5.1 Estructura de archivos a crear

```
src/tools/abutment/
  index.ts              → export const abutmentTool: ToolDef
  AbutmentTool.tsx      → componente (usa ToolFrame, useHistory, useToast, ToolActions)
  types.ts              → AbutmentInput, AbutmentResult (copiar del prototipo)
  defaults.ts           → DEFAULT_INPUT, blankAbutment() (todo en 0, como pide PreBeam), exampleAbutment()
  engine/
    earthPressure.ts    → activeK, passiveKRankine, activeKSeismic, heqAashto
    loads.ts            → buildLoadItems()
    combos.ts           → COMBOS, evaluateCombo(), pressureProfile()
    stability.ts        → verificaciones de e, deslizamiento, capacidad portante
    section.ts          → designSection() (b = 1 m)
    stem.ts / footing.ts→ demanda del vástago / integración numérica de talón y puntera
    analyze.ts          → analyzeAbutment(input) (orquesta; igual a analyze() del prototipo)
  components/
    AbutmentDrawing.tsx, RebarDrawing.tsx, AbutmentCharts.tsx
  exportXlsx.ts         → SheetBuilder (hojas: Resumen, Datos, Cargas, Combinaciones, Estabilidad, Diseño, Armado)
  __tests__/            → casos de oro (sección 12)
```

> Puede partir el archivo único `abutment.ts` del prototipo en los módulos de `engine/`; la firma pública `analyzeAbutment` no cambia.

### 5.2 Registro

```ts
// tools/abutment/index.ts
import type { ToolDef } from "../types";
import AbutmentTool from "./AbutmentTool";
export const abutmentTool: ToolDef = {
  id: "abutment", label: "Estribo de puente", group: "Puentes",
  title: "Estribo de puente en voladizo · AASHTO LRFD",
  summary: "Estabilidad, empujes, combinaciones y diseño de vástago y zapata, con dibujos, gráficas y memoria.",
  Component: AbutmentTool,
};
// tools/registry.ts  → importar y agregar al final de TOOLS
```

### 5.3 Componente (esqueleto)

```tsx
export default function AbutmentTool() {
  const history = useHistory<AbutmentInput>({ storageKey: "prebeam.abutment", initial: exampleAbutment() }); // ver firma real en lib/history.ts
  const result = useMemo(() => analyzeAbutment(history.present), [history.present]);   // recalcula SIEMPRE al editar
  return (
    <ToolFrame nav={NAV} actions={<ToolActions history={history} onExample={...} onReset={() => history.replace(blankAbutment())} onExcel={...} onCsv={...} onPrint={window.print} />}
               aside={<InputPanel .../>}>
      <section id="geometria">…<AbutmentDrawing/></section>
      …
    </ToolFrame>
  );
}
```

Requisitos de PreBeam que **deben** cumplirse: `blankAbutment()` con todo en 0 (Restablecer), botón **Ejemplo**, autoguardado, deshacer/rehacer, impresión (`.no-print`), Excel/CSV. Con entradas en 0 el motor debe devolver `errors` (no lanzar excepciones) y la UI debe mostrar el listado de pendientes con `InputIssues`.

---

## 6. Modelo de datos

Ver `AbutmentInput` en `src/engine/abutment.ts`. Reglas:

- **Unidades de entrada**: m, kN/m (reacciones por metro de ancho), kPa, kN/m³, MPa, mm (diámetros), grados.
- Si el Excel está en **sistema inglés o métrico técnico (kgf, t/m²)**, **no cambie el motor**: añada una capa `units.ts` con conversión en la frontera (entrada → SI; salida → unidad del libro). PreBeam ya trabaja la losa en pulgadas; replique el patrón.
- Reacciones: si el libro da la reacción total del puente, dividir por el ancho del estribo `L` y añadir campo `L` (ancho) para presentar totales.
- Cada campo debe tener `{ label, unit, min, max, step, hint }` para generar el formulario y las validaciones desde un único esquema.

Convenciones del motor (no las rompa):

- Origen en la **punta de la puntera**, `x` hacia el relleno, `y` hacia arriba desde la base de la zapata.
- `V` positivo hacia abajo; `H` positivo hacia la puntera (empuje del relleno).
- Excentricidad `e = B/2 − x̄` (positiva hacia la puntera).

---

## 7. Motor de cálculo — ecuaciones (por metro de ancho)

### 7.1 Geometría
```
Lh = B − Lt − tBot                    (talón)
H' = hf + hs + Lh·tanβ                (altura del plano virtual en el extremo del talón)
xs = Lt + tBot                        (cara posterior del vástago)
```
Pesos: zapata `γc·B·hf`; vástago = rectángulo `γc·tTop·hs` + triángulo `γc·½(tBot−tTop)·hs` (centroide `x = Lt + 2a/3`, `a = tBot−tTop`); relleno sobre talón `γ·Lh·hs` (+ cuña `½γLh²tanβ`); relleno sobre puntera `γ·Lt·Df` (opcional).

### 7.2 Empujes
```
Ka Rankine = cosβ (cosβ − √(cos²β − cos²φ)) / (cosβ + √(cos²β − cos²φ))        (= tan²(45−φ/2) si β = 0)
Ka Coulomb (θ=90°) = cos²φ / [cosδ (1 + √(sin(φ+δ) sin(φ−β) / (cosδ cosβ)))²]
Pa = ½ Ka γ H'² ;  Ph = Pa cosα ;  Pv = Pa senα   (α = β en Rankine, δ en Coulomb) ; Ph actúa en H'/3
Kp = tan²(45 + φf/2) ;  Rp = ½ Kp γf (Df+hf)²
```
**Sobrecarga LS** (AASHTO 3.11.6.4, Tabla 3.11.6.4-1, estribo ⟂ tráfico): `h_eq = 1.20 m (H≤1.5) → 0.90 (3.0) → 0.60 (≥6.0)` con interpolación lineal. `LSh = Ka γ h_eq H' cosα` en `H'/2`; `LSv = γ h_eq Lh` sobre el talón.

**Sismo** (Mononobe-Okabe, A11.3.1 AASHTO): `θ = atan(kh/(1−kv))`
```
Kae = cos²(φ−θ) / { cosθ cos(δ+θ) [1 + √( sin(φ+δ) sin(φ−θ−i) / (cos(δ+θ) cos i) )]² }
ΔPAE = ½ (Kae−Ka) γ H'² (1−kv) cosα   en 0.6H'        ;   inercia = kh·W(muro + relleno del talón) en su centroide
```
**[CONFIRMAR]** si el libro usa solo kh sin kv, otro punto de aplicación (0.5H') o coeficiente de aceleración de sitio As (kh = 0.5·As).

### 7.3 Combinaciones (AASHTO Tabla 3.4.1-1/-2)

| Carga | Servicio I | Resist. Ia (máx.) | Resist. Ib (mín.) | Ev. Extremo I |
|---|---|---|---|---|
| DC | 1.00 | 1.25 | 0.90 | 0.90 |
| DW | 1.00 | 1.50 | 0.65 | 0.65 |
| EV | 1.00 | 1.35 | 1.00 | 1.00 |
| EH | 1.00 | 1.50 | 1.50 | 1.50 |
| LS (h) / LS (v) | 1.00 | 1.75 / 1.75 | 1.75 / **0** | — |
| LL+IM | 1.00 | 1.75 | **0** | 0.50 |
| BR | 1.00 | 1.75 | 1.75 | — |
| EQ | — | — | — | 1.00 |

Para cada combinación: `ΣV = Σ γ·V`, `ΣH = Σ γ·H`, `ΣMr = Σ γV·V·x`, `ΣMo = Σ γH·H·y` (respecto a la punta), `x̄ = (ΣMr−ΣMo)/ΣV`, `e = B/2 − x̄`.
**[CONFIRMAR]** que el libro usa estas cuatro combinaciones y el mismo criterio de «LL = 0 en Ib». Si usa Resistencia III/V (viento), añádalas como filas de `COMBOS`: el motor es dirigido por datos, no requiere más cambios.

### 7.4 Estabilidad
| Verificación | Servicio | Resistencia / Extremo |
|---|---|---|
| Excentricidad | `|e| ≤ B/6` | `|e| ≤ B/3` (suelo) **[CONFIRMAR límite del Extremo]** |
| Deslizamiento | `FS = (μΣV + Rp)/ΣH ≥ 1.5` | `φτ·μ·ΣV + φep·Rp ≥ ΣH` (φτ = 0.8, φep = 0.5; 1.0 en extremo) |
| Volcamiento (info) | `ΣMr/ΣMo ≥ 2.0` | — |
| Portante | `q_max ≤ qa` | `q = ΣV/(B−2|e|) ≤ φb·qn` (φb = 0.45; φ = 1 en extremo) |

Distribución de presiones: si `|e| ≤ B/6` trapecio `q = ΣV/B·(1 ± 6e/B)`; si `e > B/6` triángulo de longitud `3x̄` (contacto parcial); simétrico hacia el talón.

### 7.5 Diseño estructural (b = 1 m)
**Vástago (base)** — momento por estación `z` desde la corona:
```
M(z) = γEH·(½Ka γ z² cosα)·z/3 + γLS·(Ka γ h_eq z cosα)·z/2 + γBR·BR·(yBR−hf−hs+z) + Σγ·Pvert·(xc(z) − xb)
```
Se toma la **envolvente** de las combinaciones de resistencia/extremo (el término de excentricidad vertical se resta si el apoyo queda detrás del centroide; por eso gobierna Ib en el caso por defecto). Axial despreciado en flexión (conservador). **[CONFIRMAR]** si el libro usa diagrama de interacción P-M.

**Talón y puntera**: integración numérica (120 franjas) de `w(x) = cargas − q(x)` con la presión de **cada** combinación; cortante a `dv` de la cara; se toma la envolvente.

**Sección**: `φf = 0.9`, `φv = 0.9`, `d = h − recubrimiento − db/2`
```
Rn = Md/(φ b d²) ;  ρ = (0.85f'c/fy)(1 − √(1 − 2Rn/0.85f'c)) ;  As = ρ b d
Md = máx[Mu, mín(1.2·Mcr, 1.33·Mu)] ,  Mcr = 0.63√f'c · b h²/6        (5.6.3.3)
dv = máx(0.9d, 0.72h, d − a/2) ;  φVc = 0.9·0.083·β·√f'c·b·dv  (β = 2, θ = 45°, sin estribos)
As,temp por cara = mín(1.27, máx(0.233, 0.75h/fy)) mm²/mm                (5.10.8)
ld,b = máx(0.02·Ab·fy/√f'c ; 0.06·db·fy)                                 (5.10.8.2.1)
Fisuración: s ≤ 123000·γe/(βs·fss) − 2dc ,  γe = 0.75, βs = 1 + dc/(0.7(h−dc)), fss de sección fisurada (n = Es/Ec, Ec = 4700√f'c)   (5.6.7)
```
Separación: `s = ⌊Ab·1000/As / 25⌋·25 ≤ 300 mm` (≥ 75 mm; si no, avisar).
**[CONFIRMAR]** si el libro usa ACI 318 (φ, β1, ρmín = 14/fy, cortante `0.17√f'c`) en lugar de AASHTO: PreBeam ya ofrece ACI 318-19/318-99 en la herramienta de cortante; añada `code: "AASHTO" | "ACI"` como campo y ramifique solo `designSection()`.

---

## 8. Pantallas — especificación de cada una

1. **Datos**: tarjetas por grupo (proyecto, geometría, relleno/suelo, superestructura/sobrecargas, sismo, materiales). Validación inmediata; mensajes del motor (`validate()`) en `InputIssues`.
2. **Geometría**: alzado SVG con **cotas** (B, Lt, t, Lh, hf, hs, tt, Df), suelo con achurado, viga/apoyo, **flechas de carga** (DC+DW+LL, BR, Ph, LS), **diagrama de presión de contacto** bajo la zapata y **resultante R** con `x̄` y `e`. Interruptores de capas y selector de combinación. Debajo, el esquema de armado.
3. **Cargas**: KPIs (Ka, Pa, h_eq, Kae), tabla de cargas características (V, H, x, y), matriz de factores, tabla de fuerzas factorizadas por combinación con totales.
4. **Estabilidad**: tarjeta por combinación con demanda, capacidad, razón y estado (Cumple/No cumple); KPI global con la combinación **gobernante**.
5. **Diseño**: una tarjeta por sección (vástago, talón, puntera) con Mu, Mcr, As, armado, φMn, Vu, φVc, fisuración, temperatura, ld; tabla de estaciones del vástago.
6. **Gráficas** (ver 9). 7. **Memoria**: pasos numerados con valores sustituidos (en PreBeam use `Memoria.tsx`/KaTeX; la lista de ecuaciones de la sección 7 es el contenido). 8. **Guía** (opcional): este documento renderizado.

Estados visuales: verde = cumple, rojo = no cumple, gris = informativo. Al editar cualquier entrada, los resultados se recalculan **de inmediato** (no hay botón Calcular; criterio LP-05 de la losa no aplica porque el motor es instantáneo — **[CONFIRMAR]** si el libro exige recálculo explícito).

---

## 9. Gráficas y dibujos (qué debe verse)

| Figura | Eje X | Eje Y / series | Fuente de datos |
|---|---|---|---|
| Presión de contacto | x (m) desde puntera | q (kPa), una serie por combinación, línea de qa | `combo.profile` |
| Demanda/capacidad | combinación | razones e/eLim, ΣH/capacidad, q/qlím (línea en 1.0) | `combo.*` |
| Vástago M y V | z (m) | Mu, M servicio, Vu (doble eje) | `stemStations` |
| Vástago As(z) | z (m) | As req. vs As provisto | `stemStations` |
| Talón M y V | distancia a la cara | M (área), V (línea) | `heelDiagram` |
| Puntera M y V | distancia a la punta | M, V | `toeDiagram` |
| Empuje lateral | z (m) | Tierra + LS apilados (kPa) | `Ka, γ, h_eq` |
| Aporte de cargas | carga | Momento resistente vs volcante | `combo.rows` |

En PreBeam use `ChartFrame`/`Charts.tsx` en lugar de Recharts si prefiere no añadir dependencias (el prototipo usa Recharts para ahorrar tiempo). **Cada gráfica del Excel real debe tener una equivalente**: complete esta tabla con las gráficas halladas en `xl/charts/`.

Dibujos SVG: sistema de coordenadas del motor → `X(x)=(x−xmin)·S`, `Y(y)=(ymax−y)·S` (S = px/m). Se dibuja siempre desde los datos, nunca una imagen estática. Para la impresión/Excel exporte el SVG a PNG (`canvas`) e insértelo como imagen en el `.xlsx` si el libro original lo tiene (`xlsx.ts` de PreBeam no soporta imágenes: ampliarlo o dejar los dibujos solo en pantalla/PDF **[CONFIRMAR]**).

---

## 10. Exportaciones

- **Excel** (`exportXlsx.ts` con `SheetBuilder`): hojas *Resumen, Datos, Cargas, Combinaciones, Estabilidad, Diseño, Armado*. Valores estáticos; use fórmulas solo para totales (ΣV, ΣH, ΣM) como hace PreBeam. Cada hoja con `title()`, `band()`, `head()`, `kv()`; estado con `statusCell`.
- **CSV**: una fila por verificación (`combinación, verificación, demanda, capacidad, razón, estado`).
- **Imprimir/PDF**: `@media print`, ocultar `.no-print`, saltos de página por sección.

---

## 11. Validaciones y robustez

El motor **nunca lanza**: devuelve `{ errors: string[] }`. Casos que ya cubre `validate()`: dimensiones ≤ 0, `tTop > tBot`, talón ≤ 0, `β ≥ φ`, `xb` fuera de la zapata, recubrimiento incompatible con el espesor. Casos de advertencia: `V ≤ 0` en una combinación, `FS` de servicio bajo el mínimo, M-O sin solución (`φ − θ − i < 0`), separación < 75 mm, `Vu > φVc`. Añada además: rangos físicos de φ, γ, f'c, fy; avisos de unidades improbables (p. ej. B > 30 m).

---

## 12. Pruebas y conciliación con el Excel

1. **Casos de oro**: copie 3 casos completos del libro (entradas + todas las salidas visibles) a `__tests__/golden/*.json` y compare con tolerancia `1e-6` relativa en el motor y `0.5 %` si el Excel redondea.
2. **Valores de regresión del prototipo** (caso por defecto; **no** provienen del Excel, solo evitan regresiones): `Ka = 0.3073`, `H' = 5.80 m`, `h_eq = 0.62 m`, `Pa = 93.03 kN/m`; Servicio I: `ΣV = 739.51`, `ΣH = 122.91`, `x̄ = 2.02 m`, `e = 0.48 m`, `q_max = 233.6 kPa`; Resistencia Ia: `ΣV = 1020.88`, `q = 262.5 kPa`; vástago: `Mu = 355.1 kN·m/m` (gobierna Ib), `As = 1560 mm²/m`.
3. **Identidades** (ya en `scripts/check-engine.ts`): `∫q dx = ΣV`; Rankine = Coulomb con `β = δ = 0`; `M(0) del diagrama = Mu de diseño`; `Ka` contra la fórmula cerrada `tan²(45−φ/2)`.
4. **Tabla de conciliación** (paso 3): por cada celda de salida del Excel, valor Excel vs motor. Toda diferencia > tolerancia se clasifica: *(a)* error del Excel (documentar, como PreBeam hace con «errores del documento»), *(b)* criterio distinto (parametrizar), *(c)* error del motor (corregir).
5. Instale `vitest` (`npm i -D vitest`) y añada `"test": "vitest run"`.

---

## 13. Flujo de trabajo spec-driven de PreBeam

Cree `specs/cambios/estribo-puente.md` desde `specs/plantilla.md`, con criterios verificables:

| Criterio | Resultado esperado | Verificación |
|---|---|---|
| EP-01 | La herramienta aparece en el grupo **Puentes** y muestra todas las secciones del libro | Abrir y recorrer la navegación |
| EP-02 | Los resultados de los 3 casos de oro coinciden con el Excel (tolerancia definida) | `npm test` + tabla de conciliación |
| EP-03 | Editar cualquier entrada recalcula dibujos, gráficas y memoria | Cambiar `B` y observar los 3 elementos |
| EP-04 | Cada gráfica del libro tiene una equivalente con las mismas series | Comparar con `xl/charts` |
| EP-05 | Entradas en 0 / inválidas no rompen la app y listan los pendientes | Restablecer |
| EP-06 | Excel exportado contiene las hojas acordadas y totales con fórmula | Abrir `.xlsx` |
| EP-07 | Deshacer/rehacer, autoguardado y Ejemplo funcionan | Atajos Ctrl+Z / Ctrl+Y |
| EP-08 | Impresión produce una memoria legible | Vista previa de impresión |

Actualice `specs/comportamiento.md` al integrar.

---

## 14. Plan de implementación sugerido

| Etapa | Trabajo | Salida verificable |
|---|---|---|
| 0 | Obtener el `.xlsx` real, ejecutar el script, redactar inventario | `estribo-puente-inventario.md` |
| 1 | Copiar `engine/` al repo, adaptar firmas, tests con casos de oro | `npm test` en verde |
| 2 | Formularios + `useHistory` + registro en `registry.ts` | La herramienta abre y calcula |
| 3 | Dibujos SVG (alzado, armado) | Comparación visual con el libro |
| 4 | Gráficas con `ChartFrame` | Mismas series que el Excel |
| 5 | Memoria KaTeX + impresión | PDF revisado por el ingeniero |
| 6 | Exportación Excel/CSV | `.xlsx` comparado con plantilla |
| 7 | Conciliación final, actualizar `specs/comportamiento.md`, etiqueta de versión | Acta de verificación |

Definición de terminado: build sin errores (`npm run build`), tests verdes, tabla de conciliación sin diferencias abiertas, revisión del ingeniero responsable.

---

## 15. Puntos abiertos a confirmar con el libro (lista de verificación)

- [ ] Sistema de unidades del Excel (SI, kgf/m, inglés).
- [ ] Teoría de empuje (Rankine/Coulomb), ángulo δ, uso del plano virtual en el talón.
- [ ] Tabla de sobrecarga LS usada (AASHTO 3.11.6.4 u otra) y si se aplica sobre el talón.
- [ ] Combinaciones y factores exactos; inclusión de viento (WS, WL), temperatura, retracción, frenado y su sentido.
- [ ] Límites de excentricidad (servicio B/6 o B/4; extremo B/3 u otro) y factores mínimos FS.
- [ ] Método de capacidad portante (Meyerhof B' o presión máxima) y valores φ.
- [ ] Empuje pasivo: si se incluye y con qué profundidad.
- [ ] Norma estructural (AASHTO LRFD vs ACI 318), φ, β, ρmín, cortante.
- [ ] Axial en el vástago (¿interacción P-M?).
- [ ] Aleros/alas, losa de transición, pilotes, drenaje, topes sísmicos u otros elementos con hoja propia.
- [ ] Gráficas y dibujos presentes en el libro (listado de `xl/charts`, `xl/drawings`).
- [ ] Macros/VBA y vínculos externos (tratarlos como entradas).

> Mientras estos puntos no se cierren, la herramienta es **una implementación correcta y verificada de un estribo AASHTO**, no una réplica certificada del libro «ESTRIBO-N1 PUENTE».
