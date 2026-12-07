# Cómo agregar «Apoyos elastoméricos» a DAFZhn/Prebeam

> Objetivo: completar la cadena **losa → viga → apoyo**. La herramienta recibe las reacciones que ya calcula la viga AASHTO (`VDC`, `VDW`, `VLL` en x = 0), suma temperatura y rotación, y devuelve dimensiones, capas, compresión, cortante, estabilidad y anclaje según AASHTO LRFD §14.7.

## 0. Qué se entrega

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Motor | `engine.ts` | Verificación completa Método A (§14.7.6) y B (§14.7.5), térmico, rotaciones, estabilidad, placas y anclaje |
| Diseño automático | `design.ts` | Busca L, W, hri, n y calibre de placa con menor volumen que cumpla todo |
| Rotación | `rotation.ts` | Giro de extremo de viga por HL-93 (barrido exacto de posiciones del camión y el tándem) |
| Adaptador | `fromAashto.ts` | Convierte `AashtoResult` en entradas del apoyo (tipado estructural, sin importar el motor de la viga) |
| Memoria y CSV | `memoria.ts` | Ecuación, sustitución y resultado de cada verificación |
| Verificación | `verify.ts` | Casos de ejemplos publicados (FHWA, DOT) y cálculos a mano |
| Interfaz de demostración | `BearingTool.tsx`, `BearingSchematic.tsx` | Referencia visual; se adapta a los componentes de PreBeam |

El motor no tiene dependencias y usa las mismas unidades que PreBeam: **kip, in, ksi, ft, °F, rad**.

## 1. Lo que ya sabemos de PreBeam y condiciona el diseño

- La aplicación vive en `prebeam-aashto-v3/`. Vercel usa esa carpeta como directorio raíz.
- Cada herramienta es una carpeta `src/tools/<nombre>/` con un motor, un componente y un `exportXlsx.ts`, y se registra en `src/tools/registry.ts` mediante un `ToolDef` (`id`, `label`, `group`, `title`, `summary`, `Component`).
- El motor de viga AASHTO (`src/tools/aashto/engine.ts`) ya expone todo lo que el apoyo necesita: `rows[]` con `VDC`, `VDW`, `VLL` por estación (la fila con `isSupport` es x = 0), `ybs`, `mat.Eg`, `mat.Pe`, `sec.Ic`, `sec.Ig`, `loads.*`, `defl.df` y `inp.*`.
- `VLL` ya incluye IM y el factor de distribución de cortante, con la corrección por esviaje.
- El flujo de trabajo del repositorio es guiado por especificaciones: primero `specs/cambios/<nombre>.md` con criterios de aceptación, después el código (ver `specs/plantilla.md`).
- Convenciones de herramienta: `useHistory`, `useToast`, `<ToolActions>`, una función `blank...()` con todo en 0, Excel con `SheetBuilder`, memoria con KaTeX, CSV e impresión.

> Los nombres de `lib/excelCommon.ts`, `useHistory` y `ToolActions` se tomaron de cómo los usa `aashto/`. Abre esos archivos antes del paso 5 y ajusta firmas si difieren.

## 2. Plan de trabajo

### Paso 0 · Rama y especificación (antes de tocar código)

1. Crea la rama:

```bash
git checkout -b feat/apoyos-elastomericos
```

2. Copia `docs/02-ESPECIFICACION-apoyos-elastomericos.md` a `specs/cambios/apoyos-elastomericos.md`.
3. Revisa los criterios AE-01 a AE-14 y resuelve primero las preguntas abiertas de la sección final de ese archivo. Las que cambian resultados son: método por defecto, tolerancia de G, aplicación de 0.005 rad al eje longitudinal y modelo de deformación axial.
4. Actualiza `specs/comportamiento.md` cuando el cambio quede integrado.

### Paso 1 · Copiar el motor

Desde esta demostración hacia `prebeam-aashto-v3/`:

```text
src/tools/bearing/engine.ts        → prebeam-aashto-v3/src/tools/bearing/engine.ts
src/tools/bearing/design.ts        → prebeam-aashto-v3/src/tools/bearing/design.ts
src/tools/bearing/rotation.ts      → prebeam-aashto-v3/src/tools/bearing/rotation.ts
src/tools/bearing/fromAashto.ts    → prebeam-aashto-v3/src/tools/bearing/fromAashto.ts
src/tools/bearing/memoria.ts       → prebeam-aashto-v3/src/tools/bearing/memoria.ts
src/tools/bearing/verify.ts        → prebeam-aashto-v3/src/tools/bearing/verify.ts
src/tools/bearing/BearingSchematic.tsx → prebeam-aashto-v3/src/tools/bearing/BearingSchematic.tsx
src/tools/bearing/BearingTool.tsx  → prebeam-aashto-v3/src/tools/bearing/BearingTool.tsx   (se adapta en el paso 5)
```

No copies: `sampleAashto.ts` (solo sirve para la demostración), `src/components/ui.tsx`, `src/components/Markdown.tsx`, `src/App.tsx`, `index.html`, `index.css`.

### Paso 2 · Verificar el motor antes de conectar nada

```bash
cd prebeam-aashto-v3
npm ci
npx esbuild src/tools/bearing/verify.ts --bundle --platform=node --format=esm --outfile=/tmp/verify.mjs && node /tmp/verify.mjs
```

`verify.ts` importa `sampleAashto.ts` para el caso 4. En PreBeam, o copias también ese archivo, o sustituyes ese caso por `bearingInputsFromAashto(<AashtoResult real>)`. Esa segunda opción es mejor porque prueba la cadena real.

Salida esperada: **todas las líneas con `OK`** y «Todas las verificaciones pasaron». Los casos son:

| Caso | Fuente | Qué prueba |
| --- | --- | --- |
| 1 | FHWA, ejemplo de viga pretensada, Paso 6 (Método B, apoyo fijo 7.5 × 24) | S = 5.71, σs = 1.614 ksi, hs = 0.067 y 0.030 in, A = 0.301, B = 0.321, n de levantamiento = 0.710 |
| 2 | ELASTBRG v0.1 (Método A, 14 × 26) | S = 9.10, σs = 1168 psi, Gmin = 128 psi, hrt = 2.5 in, H = 3.125 in, hs = 0.0531 y 0.0217 in |
| 3 | Estabilidad con L > W | Intercambio de L y W: límite de σs = 0.743 ksi |
| 4 | Viga BT-72 → apoyo | La cadena completa y el diseño automático |
| 5 | Cálculo a mano | Δ térmico, H = G·A·Δ/hrt y φRn del anclaje |
| 6 | Hoja en blanco | Errores controlados, sin NaN |

### Paso 3 · Registrar la herramienta

Crea `src/tools/bearing/index.ts`:

```ts
import type { ToolDef } from "../types";
import BearingTool from "./BearingTool";

export const bearingTool: ToolDef = {
  id: "aashto-elastomeric-bearing",
  label: "Apoyo elastomérico · AASHTO LRFD §14.7",
  group: "Puentes",
  title: "Diseño de apoyos elastoméricos (neopreno) según AASHTO LRFD",
  summary:
    "Apoyo laminado con acero: dimensiones y capas, compresión, deformación por cortante, rotación, estabilidad, refuerzo y anclaje. Recibe las reacciones de la viga AASHTO.",
  Component: BearingTool,
};
```

Y en `src/tools/registry.ts`:

```ts
import { bearingTool } from "./bearing";
export const TOOLS: ToolDef[] = [shearTool, continuousTool, aashtoTool, bridgeDeckTool, bearingTool];
```

### Paso 4 · Conectar la viga AASHTO con el apoyo

`ToolDef.Component` no recibe props, por eso el traspaso se hace por el almacenamiento del navegador, igual que el autoguardado actual. El cambio en la viga es mínimo y no toca su motor.

En `src/tools/aashto/AashtoTool.tsx`, donde ya existe `res` (el `AashtoResult` o `null`):

```tsx
import { useEffect } from "react";
import { bearingInputsFromAashto } from "../bearing/fromAashto";

// dentro del componente, después de calcular `res`:
useEffect(() => {
  if (!res) return;
  try {
    const { inputs, notes } = bearingInputsFromAashto(res);
    localStorage.setItem(
      "prebeam.bearing.handoff",
      JSON.stringify({ at: Date.now(), source: inp.element, kind: res.kind, inputs, notes }),
    );
  } catch {
    /* sin almacenamiento disponible */
  }
}, [res]);
```

En `BearingTool.tsx`, sustituye `loadFromBeam` de la demostración por la lectura del traspaso:

```tsx
const importFromBeam = () => {
  const raw = localStorage.getItem("prebeam.bearing.handoff");
  if (!raw) return toast("Calcule primero la viga AASHTO.");
  const h = JSON.parse(raw) as { source: string; kind: string; inputs: BearingInputs; notes: string[] };
  replace({ ...h.inputs, project: inp.project, element: `Apoyo · ${h.source}`, author: inp.author });
  setNotes(h.notes);
};
```

Reglas del adaptador que debes conservar:

- **Reacciones**: `PDC = VDC`, `PDW = VDW`, `PLL = VLL` en la fila `isSupport` (x = 0) de la viga **gobernante** (`res.kind`). Si el proyecto usa vigas distintas en el exterior, repite el traspaso para cada una y diseña el apoyo con la mayor reacción.
- **Sin factorizar**: los apoyos se verifican en Servicio I. La reacción última `Pu` se calcula solo para informar y para el anclaje.
- **IM**: `PLL` incluye IM. Es conservador para esfuerzos. Si exportas `liveAt` desde el motor de la viga (agrega `export` a esa función, si no lo está), puedes pasar `PLLnoIM = DF·(Vveh + Vlane)` para la deflexión axial.
- **Rotación de carga viva**: se calcula en `rotation.ts` con inercia compuesta y el factor `defl.df`. Es una cota de ingeniería, no un análisis de rigidez.
- **Rotación permanente**: carga permanente menos camber del pretensado, integrado con `ybs` de las filas. Si el neto es favorable (negativo), se usa 0, como recomienda FHWA.
- **Dimensiones máximas**: `Lmax = supportW`, `Wmax = bb − 4 in` (1 in de chaflán y 1 in de holgura por lado). Ajústalas al detalle real del asiento.
- **Longitud de dilatación**: `Lexp = L/2` si ambos extremos comparten el movimiento. Para un extremo fijo, `Lexp = L`.

### Paso 5 · Adaptar la interfaz a los patrones de PreBeam

`BearingTool.tsx` de la demostración usa `useState`, `localStorage` y componentes propios. Para integrarlo:

1. Abre `AashtoTool.tsx` y copia su cabecera de hooks: `useHistory`, `useToast` y `<ToolActions>`. Sustituye el `useState` de `inp` y el botón «Deshacer» de la demostración.
2. Usa `blankBearing(author)` como función de reinicio y `DEFAULT_BEARING` como ejemplo, igual que `blankAashto` y `DEFAULT_AASHTO`.
3. Sustituye `NumField`, `SelectField`, `Section` y `Stat` por los equivalentes de `AashtoInputPanel.tsx` y de las tarjetas de resultados. La estructura de secciones y campos se conserva.
4. Mantén `analyzeBearing(inp)` dentro de un `useMemo`. Si el resultado es `{ ok: false }`, muestra `errors` y desactiva Excel, CSV e impresión.
5. La memoria con KaTeX sigue el patrón de `AashtoMemoria.tsx`. `buildMemoria()` ya entrega, por sección, `eq`, `sub` y `res`. Convierte `eq` a LaTeX si quieres el mismo aspecto.
6. Reutiliza el estilo visual: Archivo, IBM Plex Mono, superficie hueso, negro mineral y acento lima.

### Paso 6 · Excel

Crea `src/tools/bearing/exportXlsx.ts` con el patrón de `aashto/exportXlsx.ts`:

```ts
import { dateLong, num, SheetBuilder } from "../../lib/excelCommon";
import { buildXlsx, downloadXlsx, safeFileName, type Sheet } from "../../lib/xlsx";
import type { BearingResult } from "./engine";
import { buildMemoria } from "./memoria";

export function buildBearingSheets(res: BearingResult): Sheet[] {
  const inp = res.inp;

  const s1 = new SheetBuilder(4);
  s1.title("PreBeam · Apoyo elastomérico según AASHTO LRFD §14.7");
  s1.muted("Herramienta de apoyo: los resultados deben ser revisados por el ingeniero responsable.");
  s1.blank();
  s1.band("Proyecto");
  s1.kv("Proyecto", inp.project || "—");
  s1.kv("Elemento", inp.element || "—");
  s1.kv("Calculó", inp.author || "—");
  s1.kv("Fecha", dateLong());
  s1.kv("Unidades", "kip · in · ksi · °F");
  s1.blank();
  s1.band("Resultado");
  s1.kv("Verificación", { v: res.allOk ? "CUMPLE" : "NO CUMPLE", s: res.allOk ? "ok" : "fail" });
  s1.kv("Apoyo", res.geom.label, "", `Método ${res.method} · ${inp.nInt} capas de ${inp.hri} in + 2 cubiertas de ${inp.hre} in`);
  s1.kv("σs", num(res.loads.sTL, "n3"), "ksi");
  s1.kv("Δs", num(res.movement.dS, "n3"), "in");
  s1.kv("H", num(res.movement.H, "n2"), "kip");
  s1.blank();
  s1.band("Verificaciones");
  s1.head("Verificación", "Demanda", "Capacidad", "D/C");
  res.checks.forEach((c) =>
    s1.add([
      { v: `${c.label} (§${c.clause})`, s: "label" },
      num(c.demand, "n3"),
      isFinite(c.capacity) ? num(c.capacity, "n3") : "∞",
      { v: Number.isFinite(c.dc) ? c.dc : 99, s: c.ok ? "ok" : "fail" },
    ]),
  );
  // Hoja «Memoria»: buildMemoria(res) → una fila por paso (título, ecuación, sustitución, resultado)
  void buildMemoria;
  // Convierte cada SheetBuilder en Sheet con la misma llamada que usa el final de buildAashtoSheets().
  return [/* s1.<build>("Resumen"), … */] as Sheet[];
}

export function downloadBearingXlsx(res: BearingResult) {
  downloadXlsx(safeFileName(`Apoyo-${res.inp.element || "elastomerico"}`), buildXlsx(buildBearingSheets(res)));
}
```

> El final de `buildAashtoSheets` (la llamada que convierte cada `SheetBuilder` en una hoja) no se pudo leer completo desde el repositorio. Copia esa línea tal cual y revisa las firmas de `num`, `kv` y `add` en `lib/excelCommon.ts`.

Hojas sugeridas: **Resumen** (veredicto y apoyo), **Datos de entrada**, **Verificaciones** (tabla `checks`), **Memoria** (pasos de `buildMemoria`) y **Diseño** (candidatos, si se ejecutó).

### Paso 7 · Compilar y probar

```bash
cd prebeam-aashto-v3
npm run build
npm run dev
```

1. Abre **Viga de puente · AASHTO LRFD (HL-93)** con los datos de ejemplo (BT-72, L = 110 ft) y verifica que calcula.
2. Abre **Apoyo elastomérico** y pulsa **Importar de la viga AASHTO**.
3. Comprueba que `PDC`, `PDW` y `PLL` coinciden con las reacciones de la fila de apoyo (x = 0) de la tabla de la viga.
4. Pulsa **Dimensionar apoyo**, aplica el primer candidato y confirma que el veredicto es CUMPLE.
5. Cambia la dureza, G, el espacio disponible o la temperatura y verifica que los resultados se actualizan sin quedar valores anteriores.

No hace falta instalar dependencias. El motor es TypeScript puro.

## 3. Hipótesis y puntos que debe confirmar el ingeniero responsable

Los coeficientes están centralizados en la constante `LIM` de `engine.ts`. Confirma contra la edición de AASHTO LRFD vigente en el proyecto:

1. **Numeración de artículos del Método B.** Cambió entre 2007 y 2009+. El motor cita 14.7.5.3.2 (compresión), .3.3 (deformación combinada), .3.4 (cortante), .3.5 (levantamiento), .3.6 (estabilidad) y .3.7 (refuerzo). Corrígelos en las cadenas `clause`.
2. **Límites de compresión del Método B.** Con cortante: σs ≤ 1.66·G·S ≤ 1.60 ksi y σL ≤ 0.66·G·S. Fijo: σs ≤ 2.00·G·S ≤ 1.75 ksi y σL ≤ 1.00·G·S.
3. **Método A.** σs ≤ 1.25 ksi y ≤ 1.25·G·S (+10 % si es fijo), ε ≤ 0.07, hrt ≥ 2Δs, levantamiento con 0.5, H ≤ L/3, S²/n < 22 (≤ 2 capas internas) o 20.
4. **Levantamiento del Método B.** Se usa σs ≥ 1.0·G·S·[(θx/n)(L/hri)² + (θz/n)(W/hri)²]. Confirma la forma biaxial en la edición vigente.
5. **Deformación axial.** La edición exige la curva de C14.7.5.3.3 o datos del fabricante. El motor usa `Ec = 3G(1 + 2κS²)`, módulo volumétrico de 450 ksi y un factor de no linealidad de 1.5. Esas verificaciones salen marcadas como **estimadas** e **informativas** y no gobiernan el veredicto. Introduce `ε` de la curva para que cuenten.
6. **0.005 rad de incertidumbre.** Se aplica por defecto al giro de la viga (eje transversal). Para el eje longitudinal el valor por defecto es 0, porque con W/hri grande vuelve inviable casi cualquier apoyo ancho. Cámbialo si el proyecto lo exige.
7. **G y tolerancia.** G ± 15 % (M251): `Gmin` en capacidad y estabilidad, `Gmax` en fuerza horizontal y levantamiento. Para reproducir ejemplos publicados que usan G fijo, pon la tolerancia en 0.
8. **Anclaje.** Se asegura el apoyo si es fijo o si H + Hbr > 0.2·Pmin. El cortante del anclaje usa 0.38 o 0.48 · Ab · Fub con φ = 0.65 (F1554 Gr. 36 y 55, A307) o 0.80 (F1554 Gr. 105, A325). No se verifica concreto (arrancamiento, borde), solo el acero.
9. **Fuera de alcance:** apoyos circulares, almohadillas simples, deslizamiento (PTFE), pandeo a Resistencia o Evento Extremo, diseño de placas de asiento y topes sísmicos.

## 4. Prompt listo para pegar en un agente (Codex, Claude Code, Copilot)

```text
Trabaja en el repositorio DAFZhn/Prebeam, carpeta prebeam-aashto-v3 (React + Vite + Tailwind, TypeScript, Node 24).
Tarea: agregar la herramienta «Apoyo elastomérico · AASHTO LRFD §14.7» al grupo Puentes.

Reglas del repositorio:
1. Sigue el flujo guiado por especificaciones: crea primero specs/cambios/apoyos-elastomericos.md a partir de specs/plantilla.md, con criterios de aceptación AE-01…AE-14, y no modifiques código sin ellos.
2. Una herramienta es una carpeta src/tools/<nombre>/ con motor, componente y exportXlsx.ts; se registra en src/tools/registry.ts con un ToolDef. Usa useHistory, useToast, <ToolActions>, blankBearing() con todo en 0, SheetBuilder de lib/excelCommon.ts y la memoria KaTeX como en src/tools/aashto/.
3. Unidades kip, in, ksi, ft, °F, rad. El motor es TypeScript puro, sin dependencias nuevas.

Archivos ya escritos que debes colocar en src/tools/bearing/: engine.ts, design.ts, rotation.ts, fromAashto.ts, memoria.ts, verify.ts, BearingSchematic.tsx y BearingTool.tsx (adapta este último a los hooks y componentes de PreBeam).

Pasos:
a) Ejecuta verify.ts con esbuild y confirma que todas las líneas dicen OK.
b) Crea src/tools/bearing/index.ts con el ToolDef (id aashto-elastomeric-bearing, group Puentes) y regístralo.
c) En src/tools/aashto/AashtoTool.tsx agrega un useEffect que guarde bearingInputsFromAashto(res) en localStorage con la clave prebeam.bearing.handoff. No modifiques src/tools/aashto/engine.ts.
d) En BearingTool.tsx implementa «Importar de la viga AASHTO» leyendo esa clave y muestra las notas del adaptador.
e) Implementa exportXlsx.ts copiando el patrón de src/tools/aashto/exportXlsx.ts (hojas Resumen, Datos de entrada, Verificaciones, Memoria, Diseño).
f) Ejecuta npm run build y npm run dev. Con la viga de ejemplo BT-72 L = 110 ft, importa las reacciones, dimensiona el apoyo y confirma que PDC, PDW y PLL coinciden con la fila x = 0 de la viga.
g) Registra en la especificación el caso usado, el resultado observado y cualquier diferencia, y actualiza specs/comportamiento.md.

No cambies los resultados del motor de viga. Entrega un resumen con archivos tocados y los criterios AE verificados.
```

## 5. Lista de control para el PR

- [ ] `specs/cambios/apoyos-elastomericos.md` con criterios AE-01 a AE-14 y evidencia de cada uno.
- [ ] `verify.ts` pasa; la salida está pegada en la descripción del PR.
- [ ] `npm run build` termina sin errores de TypeScript.
- [ ] La herramienta aparece en **Puentes**.
- [ ] El traspaso desde la viga AASHTO funciona y no altera los resultados de la viga.
- [ ] Hoja en blanco: sin `NaN`, con mensajes de error y Excel desactivado.
- [ ] Excel abre con las cinco hojas.
- [ ] README actualizado: nueva herramienta en «Herramientas incluidas» y en la guía «Añadir una herramienta nueva».
- [ ] Etiqueta sugerida: `v3.2.0`.

Mensajes de commit sugeridos:

```text
spec: apoyos elastoméricos AASHTO §14.7 (criterios AE-01…AE-14)
feat(bearing): motor Método A/B, térmico, rotación, estabilidad y anclaje
feat(bearing): diseño automático y adaptador desde viga AASHTO
feat(bearing): interfaz, memoria, CSV y Excel
docs: README y especificación vigente
```
