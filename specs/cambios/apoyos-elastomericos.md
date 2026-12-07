# Apoyos elastoméricos (neopreno) según AASHTO LRFD §14.7

Especificación de cambio para `specs/cambios/apoyos-elastomericos.md`. Basada en PreBeam v3.1.1. Completa la cadena losa → viga → apoyo.

## Resultado que necesita el usuario

Un ingeniero que ya calculó una viga pretensada con la herramienta **Viga de puente · AASHTO LRFD (HL-93)** necesita, sin recapturar cargas, el apoyo elastomérico de esa viga: dimensiones, número y espesor de capas, placas de acero, verificación de compresión, deformación por cortante, rotación, estabilidad y anclaje, con memoria de cálculo imprimible y exportable.

## Alcance

- Apoyos rectangulares de elastómero laminado con acero.
- Método A (§14.7.6) y Método B (§14.7.5), móviles o fijos contra traslación.
- Entradas: reacciones de la viga (`VDC`, `VDW`, `VLL` en x = 0), temperatura, fluencia y retracción, rotaciones, material y geometría.
- Salidas: dimensiones y capas, esfuerzos, factor de forma, deformaciones, estabilidad, placas, fuerza horizontal y anclaje.

**Fuera de alcance:** apoyos circulares, almohadillas simples, fibra de vidrio, deslizamiento (PTFE), pandeo a Resistencia o Evento Extremo, diseño de la placa de asiento, topes sísmicos y verificación del concreto del anclaje.

## Criterios de aceptación

| Criterio | Resultado esperado | Verificación |
| --- | --- | --- |
| AE-01 | La herramienta aparece en el grupo Puentes con el nombre «Apoyo elastomérico · AASHTO LRFD §14.7». | Abrir la aplicación y ver el menú de Puentes. |
| AE-02 | **Importar de la viga AASHTO** carga `PDC = VDC`, `PDW = VDW` y `PLL = VLL` de la fila de apoyo (x = 0) de la viga gobernante, y muestra la nota de origen. | Calcular la viga BT-72, L = 110 ft, importar y contrastar con la tabla de la viga. |
| AE-03 | Se elige Método A o B y apoyo móvil o fijo. Cada verificación indica artículo, ecuación, demanda, capacidad y D/C. | Cambiar de método y comprobar que las filas cambian. |
| AE-04 | El movimiento de diseño es Δs = γTU · máx(contracción, expansión) · fsub + Δconstructivo, con contracción = α·Lexp·(Tinst − Tmin) + εcs·Lexp. La fuerza H = Gmax·A·Δs/hrt. | Caso 5 de `verify.ts`: 0.360 in y 4.320 kip. |
| AE-05 | Las rotaciones se estiman desde la viga (HL-93 con inercia compuesta y camber del pretensado) y son editables. Se suman 0.005 rad de incertidumbre y la pendiente del asiento si no hay placa biselada. | Comparar θLL con un cálculo manual de la viga simple. |
| AE-06 | Compresión: Método B con σs ≤ 1.66·G·S ≤ 1.60 ksi y σL ≤ 0.66·G·S (fijo: 2.00·G·S ≤ 1.75 ksi y 1.00·G·S). Método A con σs ≤ 1.25 ksi y ≤ 1.25·G·S. Capacidad con Gmin. | Casos 1 y 2 de `verify.ts`. |
| AE-07 | Método B: γ = γa,st + γr,st + γs,st + 1.75(γa,cy + γr,cy + γs,cy) ≤ 5.0. Ambos métodos: hrt ≥ 2Δs. | Verificar a mano γ para el caso 4. |
| AE-08 | Levantamiento por rotación con Gmax y n efectivo. En apoyos fijos, esfuerzo en bordes. | Caso 1: n requerido = 0.710 para el ejemplo de FHWA. |
| AE-09 | Estabilidad: Método B con A y B (L y W intercambiados si L > W) y σs ≤ G·S/(2A − B) o G·S/(A − B) si es fijo. Método A con H ≤ L/3 y W/3 con H total incluyendo placas. | Casos 1, 2 y 3. |
| AE-10 | Placas: hs ≥ 3·hmax·σs/Fy y hs ≥ 2·hmax·σL/ΔFTH, con mínimo 0.0625 in. | Casos 1 y 2. |
| AE-11 | Anclaje: se exige si el apoyo es fijo o si H + Hbr > 0.2·Pmin. Se dimensionan los anclajes al cortante horizontal y se informa el mínimo. | Caso 5. |
| AE-12 | **Dimensionar apoyo** devuelve combinaciones que cumplen todo, ordenadas por volumen, y **Aplicar** las carga en el formulario. | Caso 4: el primer candidato cumple con D/C ≤ 0.95. |
| AE-13 | Memoria paso a paso (ecuación, sustitución, resultado), CSV, impresión y Excel con las hojas Resumen, Datos de entrada, Verificaciones, Memoria y Diseño. | Descargar y revisar cada hoja. |
| AE-14 | Al reiniciar (todo en 0) o con datos inválidos, no aparece `NaN`: se listan los errores y se desactivan Excel, CSV e impresión. Al editar una entrada los resultados se actualizan de inmediato. | Reiniciar y editar un valor. |

## Ecuaciones implementadas

| Concepto | Ecuación |
| --- | --- |
| Factor de forma | `S = L·W / [2·hmax·(L + W)]` |
| Espesor elastomérico y total | `hrt = n·hri + 2·hre` ; `H = hrt + (n + 1)·hs` |
| Capas efectivas | `n = capas internas + ½ por cada cubierta > ½·hri` |
| Esfuerzos | `σs = (PDC + PDW + PLL)/A` ; `σL = PLL/A` |
| Movimiento | `Δs = γTU·Δo·fsub + Δextra` ; `Δo = máx(α·Lexp·ΔT_baja + εcs·Lexp, α·Lexp·ΔT_alta)` |
| Cortante | `hrt ≥ 2Δs` ; `H = Gmax·A·Δs/hrt` |
| Deformación combinada (B) | `γa = 1.4·σ/(G·S)` ; `γr = 0.5·[(L/hri)²θx + (W/hri)²θz]/n` ; `γs = Δ/hrt` ; `γ ≤ 5.0` |
| Levantamiento | `σs ≥ c·G·S·[(L/hri)²θx + (W/hri)²θz]/n` con c = 0.5 (A) y 1.0 (B) |
| Bordes (B, fijo) | `σs ≤ 2.25·G·S·[1 − 0.167·(θ/n)(B/hri)²]` |
| Estabilidad (B) | `A = 1.92·(hrt/L)/√(1 + 2L/W)` ; `B = 2.67/[(S + 2)(1 + L/4W)]` ; `2A ≤ B` |
| Placas | `hs ≥ 3·hmax·σs/Fy` ; `hs ≥ 2·hmax·σL/ΔFTH` |
| Anclaje | `n ≥ Hd / (φ·0.38·Ab·Fub)` (0.48 con rosca fuera del plano de corte) |

## Casos de verificación

| Caso | Datos | Resultado de PreBeam | Referencia |
| --- | --- | --- | --- |
| FHWA, Paso 6, Método B, fijo | 7.5 × 24 in, hri = 0.5, 2 capas internas, cubiertas 0.25, G = 0.150 ksi, PTL = 290.5 kip, PLL = 129.9 kip, θ = 0.005944 | S = 5.71, σs = 1.614 ksi, σL = 0.722 ksi, hs = 0.067 y 0.030 in, A = 0.301, B = 0.321 (estable), n de levantamiento = 0.710 | Ejemplo de diseño de viga pretensada, FHWA |
| ELASTBRG v0.1, Método A | 14 × 26 in, hri = 0.5, 4 capas internas, cubiertas 0.25, hs = 0.125, Fy = 33 ksi, 235 + 190 kip | S = 9.10, σs = 1168 psi, Gmin = 127.5 psi, hrt = 2.5 in, H = 3.125 in, hs = 0.0531 y 0.0217 in | Memoria de cálculo del DOT |
| Estabilidad, L > W | 20 × 10 in, hri = 0.5, n = 10, G = 0.136 ksi | Límite de σs = 0.743 ksi | Revisión de AASHTO 14.7.5.3.x |
| Cadena BT-72 | L = 110 ft, S = 9 ft, 5 vigas, HL-93 | PDC = 105.25 kip, PDW = 12.99 kip, PLL = 108.59 kip, θLL = 0.00144 rad, Δs = 0.475 in; apoyo 10 × 22 × 3 1/8 in (4 × 1/2 in + 2 × 1/4 in + 5 placas de 0.1196 in): σs = 1.031 ksi, γ = 2.80, D/C = 0.85 | Datos de demostración; contrastar con la viga real |
| Dimensionamiento BT-72 | Mismos datos, Lmax = 10 in, Wmax = 22 in | Método B: 8 × 22 × 1 15/16 in con 3 capas de 3/8 in y placas de 0.0747 in, D/C = 0.94 | `designBearing()` |

> La viga de ejemplo de la demostración usa una reacción de carga viva aproximada. En PreBeam, registra aquí el valor que arroja la viga real y la diferencia con estos números.

## Hipótesis y decisiones

- La reacción de carga viva incluye IM y se usa tal cual para esfuerzos (conservador).
- La rotación permanente neta favorable no se aprovecha: se toma 0.
- `Lexp = L/2` por defecto; un extremo fijo requiere `Lexp = L`.
- La deformación axial se estima con un modelo analítico y no gobierna el veredicto hasta que se ingrese `ε` de la curva AASHTO o del fabricante.
- Los 0.005 rad de incertidumbre se aplican al eje transversal; el eje longitudinal arranca en 0.
- G ± 15 %: `Gmin` para capacidad y estabilidad; `Gmax` para fuerzas y levantamiento.

## Preguntas abiertas (resolver antes de implementar)

1. ¿Qué edición de AASHTO LRFD rige el proyecto? Determina la numeración de artículos del Método B y el valor de c en levantamiento.
2. ¿Método por defecto A o B? B permite más capacidad pero exige control de calidad M251.
3. ¿Se aplica 0.005 rad también al eje longitudinal?
4. ¿Se usa una tabla de curvas ε–σ del fabricante en lugar del modelo analítico?
5. ¿El diseño de la viga exterior se hace con las reacciones de la viga gobernante o por separado?
6. ¿Qué dimensiones máximas del asiento se usarán por defecto (L y W)?

## Registro de verificación

Completar al implementar: caso usado, resultado observado y diferencias por criterio AE-01 a AE-14.
