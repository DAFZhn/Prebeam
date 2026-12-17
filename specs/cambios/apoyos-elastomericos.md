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

## PreBeam 3.8.0 · Auditoría de apoyos

Estos criterios precisan AE-05, AE-08, AE-11, AE-12 y AE-13 para el modelo preliminar de PreBeam.

- AE-15. Conservar el signo de los giros permanentes, incluso al importar. En cada eje, envolver ambas direcciones con magnitudes de los giros y tolerancias desfavorables. Revisar levantamiento con PD y giro permanente, y con PTL y giro total. No usar el peso de tráfico para justificar el contacto sin tráfico. Es una envolvente conservadora, sin correlación por posición de vehículos.
- AE-16. En fijo, Hext debe representar la envolvente de diseño externa completa. Si falta, marcar revisión y mostrar únicamente el mínimo conocido por frenado. Conservar la demanda mayor entre Hext y Hbr. En móvil usar la mayor de Hext y H térmica + Hbr. Cuando se requiera anclaje, ninguna combinación sin pernos o sin diámetro puede aprobarse. El control es del acero a corte, no del concreto ni del sistema de restricción completo.
- AE-17. Separar elastómero, placas, anclaje y estado global. Una excedencia estimada de deformación o junta implica revisión. Una falla con datos definidos prevalece. Impedir que el optimizador aplique una combinación fallida, pendiente o fuera del D/C objetivo en cualquiera de las verificaciones de resistencia. No reutilizar deformaciones de una geometría para otra sin recalcularlas.
- AE-18. Conservar la edición declarada por el usuario como dato documental. Identificar los controles históricos junto a los de deformación combinada, sin atribuir el conjunto a una sola edición. Mantener trazabilidad en la interfaz, memoria, Excel, CSV e informe compartido. Los proyectos anteriores sin edición siguen siendo legibles.
- AE-19. Reproducir ambos signos y ejes, solo carga permanente, anclaje fijo sin datos y con frenado, D/C de pernos, deformaciones estimadas y suministradas, y dimensionamiento. Verificar móvil, escritorio, exportación y enlaces locales. No publicar antes de aprobación.

### Contraste de referencias

- [FHWA, ejemplo histórico de diseño, paso 6](https://www.fhwa.dot.gov/bridge/Lrfd/pscus06.cfm). El ejemplo de levantamiento usa el giro de servicio y la compresión correspondiente. Para el caso del ejemplo, n requerido es aproximadamente 0.710.
- [WSDOT, ejemplo de PGSuper de 2024, capítulo 10](https://www.wsdot.wa.gov/eesc/bridge/software/Files/Examples/Design_Example.pdf#page=7). Distingue deformación combinada en 14.7.5.3.3, estabilidad en 14.7.5.3.4 y placas en 14.7.5.3.5.
- [WSDOT, rotaciones de diseño](https://www.wsdot.wa.gov/publications/manuals/fulltext/M23-50/Chapter15.pdf#page=46). Contrastar tolerancias con los requisitos del propietario.

Quedan fuera la certificación de una edición contractual, el diseño sísmico, la rotura del concreto y la caracterización del elastómero a partir de ensayos. Las referencias de contraste no sustituyen los documentos del proyecto.

- AE-20. En Método B comprobar también γa,st ≤ 3.0. En el modelo de restricción traslacional ideal, la demanda térmica libre es informativa. Conservar desplazamientos impuestos residuales y considerar su fuerza junto al frenado como mínimo de la envolvente de anclaje. Hext sigue siendo obligatoria. Un apoyo con restricción parcial requiere análisis de compatibilidad externo.
- Ver [FHWA, paso 6.1.2.4, límites](https://www.fhwa.dot.gov/bridge/pubs/nhi15058.pdf#page=502) y [caso fijo y resultado combinado](https://rosap.ntl.bts.gov/view/dot/53648/dot_53648_DS1.pdf#page=504). El caso separa 0.005 rad de incertidumbre y 0.000944 rad de tráfico. Contrastar γ combinada con 3.89 dentro del redondeo publicado.

### Segunda revisión · ámbito, placas y restricción

- AE-21. Para el método A separar el requisito S²/n < 22 de las recomendaciones de C14.7.6.1 de la sexta edición (2012). En rectángulos con n ≥ 3 revisar a partir de 20 y en cuadrados o casi cuadrados a partir de 16. El usuario identifica los casi cuadrados. Reportar revisión en el intervalo de recomendación y excluirlo del dimensionamiento. Verificar que el giro principal corresponda al eje transversal. Usar n interior por defecto y permitir el crédito de dos medias capas si hre ≥ hri/2. Mantener separado el conteo de los controles de giro previos. Distinguir levantamiento complementario de la verificación de aplicabilidad.
- AE-22. Compartir el cálculo de placas de ambos métodos con el buscador. Revisar servicio y fatiga con hri, ΔFTH de 24 ksi y mínimo de fabricación de 1/16 in. Para perforaciones solo en la lámina usar el menor cociente de ancho neto a bruto y multiplicar los espesores de resistencia por 2 bruto/neto. El cálculo presupone elastómero continuo y cociente constante para alternativas. Comprobar con [CDOT, manual 2024, ejemplo 2](https://www.codot.gov/programs/bridge/bridge-manuals/design_manual/cdot_bridge_design_manual_2024_02.pdf#page=338).
- AE-23. Para el método B con dos cubiertas sin placas exteriores adheridas, revisar la necesidad de restricción horizontal por giro separadamente del criterio de fricción. Aplicar el ejemplo 10.7 de [WSDOT, 2024](https://www.wsdot.wa.gov/eesc/bridge/software/Files/Examples/Design_Example.pdf#page=111) con G máximo y envolvente de ambos ejes. Revisar también el estado permanente como criterio adicional de PreBeam. Desde igualdad exigir restricción y Hext. No interpretar esta relación como utilización del acero. Exponer motivos y datos en informes.
- Contraste documental con [sexta edición, sección 14](https://en.metraconsultant.com/wp-content/uploads/2022/01/AASHTO-LRFD-2012-BridgeDesignSpecifications-6th-Ed-US.pdf#page=1604), artículos 14.7.6.1, 14.7.6.3.5a, 14.7.6.3.7, 14.7.5.3.5 y 14.7.5.4. La edición contractual, la compatibilidad del sistema, la flexión e interacción y la resistencia del concreto siguen pendientes de comprobación específica.

### Tercera revisión · deformaciones y servicio

- AE-24. En B evaluar en cada dirección la deformación por carga axial, giro y traslación, tanto estática como cíclica, con coeficientes de [WSDOT PGSuper 2024, §10.5](https://www.wsdot.wa.gov/eesc/bridge/software/Files/Examples/Design_Example.pdf#page=108). Usar ambas dimensiones, n + η con igualdad a media capa y G mínimo para deformaciones. Mantener el caso FHWA con coeficientes fijos, los controles históricos y la envolvente sin levantamiento en un bloque complementario separado. Las excedencias complementarias continúan bloqueando el diseño automático. Reportar el estado de cada bloque y el del conjunto sin certificar una edición contractual.
- AE-25. Para deformación axial usar el extremo flexible de G en el modelo analítico. Permitir datos independientes de curva para carga permanente, viva e instantánea total en cada tipo de capa. El cero solicita estimar la capa correspondiente. Identificar estimaciones y limpiar datos de curva al cambiar geometría, cargas o material. Distinguir asentamiento permanente inicial, fluencia y largo plazo. Comparar con [CDOT, ejemplo 2](https://www.codot.gov/programs/bridge/bridge-manuals/design_manual/cdot_bridge_design_manual_2024_02.pdf#page=343) y documentar el criterio interno de 7 % con referencia [NYSDOT 2010](https://www.dot.ny.gov/divisions/engineering/structures/repository/manuals/brman-usc/2010_nysdot_Br_Man_repl_pgs.pdf#page=193). El ejemplo de CDOT usa 9 %. Conservar 7 % hasta conocer el contrato.
- AE-26. Conservar por separado la reacción con IM y sin IM desde la viga. Solo el vehículo recibe impacto según el [ejemplo de FHWA](https://www.fhwa.dot.gov/BRIDGE/lrfd/us_ds3.cfm). Emplear la segunda en la deformación axial inicial del método A. Para juntas usar la carga con IM como envolvente de PreBeam. Las curvas se ingresan para el caso indicado. Los factores de resistencia solo modifican Pu.
- AE-27. Distinguir G por dureza de G especificado. Mostrar el intervalo realmente utilizado con la tolerancia de proyecto y avisar si se reduce la tolerancia de referencia. En B la ausencia de G especificado o valores fuera del intervalo de referencia exigen revisión y excluyen candidatos. Contraste con [MassDOT, cap. 3](https://massdot.docs.mass.gov/hwy-bridge-manual/part-1/ch3-bridge-design-guidelines_0125.pdf#page=61). No asignar por defecto una edición del propietario.

**Resultados de contraste.** En WSDOT, capítulo 10.5, con 215.60 kip permanentes y 50.51 kip cíclicos, se obtienen 3.9680 en L y 3.8510 en W. Para W la ecuación publicada de Dr da 0.300924 frente al valor impreso 0.302. Se conservó la expresión corroborada en [NCHRP 596](https://www.trb.org/publications/nchrp/nchrp_rpt_596.pdf#page=52). El contraste abarca la deformación por eje. La exigencia complementaria de contacto de PreBeam puede cambiar el resultado global. En el ejemplo 2 de CDOT, usando sus deformaciones de curva en las dos capas, se obtienen 0.048125 in permanentes iniciales, 0.06015625 in a largo plazo y 0.01375 in por carga viva. Estos valores de referencia no se cargan como ensayos de fabricante del proyecto.

### Cuarta revisión · fuerzas horizontales, fricción y anclajes

Estos criterios precisan AE-16, AE-20 y AE-23. La revisión se limita a apoyos rectangulares sin placas exteriores adheridas y pernos a corte directo. La edición de proyecto sigue sin definirse.

- AE-28. En servicio obtener k = Gmáx A / hrt y sumar el frenado adverso solo en L. Combinar L y W con la norma euclídea. En la comprobación de desplazamiento usar Gmín para la componente de frenado del móvil. En fijo mantener solo movimientos residuales. Una envolvente de servicio adicional por apoyo incluye todas las acciones simultáneas y se compara por máximo con el caso calculado, sin volver a sumar frenado. Es un dato para deslizamiento. Las demás deformaciones impuestas se introducen en los movimientos. Contrastar con [WSDOT PGSuper 10.8](https://www.wsdot.wa.gov/eesc/bridge/software/Files/Examples/Design_Example.pdf#page=111) y [CDOT, ejemplo 2](https://www.codot.gov/programs/bridge/bridge-manuals/design_manual/cdot_bridge_design_manual_2024_02.pdf#page=344).
- AE-29. En el asiento en servicio usar N = máx(0, Pmin − P ascendente). El cero histórico de Pmin conserva PDC como estimación, sin añadir tráfico descendente. Con reacción ascendente igual o mayor que la compresión, bloquear aprobación y dimensionamiento por pérdida de contacto. μ de referencia 0.20 solo para superficies apropiadas. Cero desactiva la fricción. La restricción por giro o por condición fija es independiente del deslizamiento. Ver [Iowa DOT §5.7](https://iowadot.gov/media/4643/download#page=12).
- AE-30. Separar la envolvente factorizada Hext de resistencia de la comprobación de fricción y de la envolvente de evento extremo, que requiere φ propio cuando se declara. No deducir fricción de la demanda de pernos. Si se requiere anclaje y Hext falta o queda por debajo del caso de servicio, exigir revisión, sin esconder fallas conocidas. Una Hext positiva significa que el usuario solicita revisar los pernos. Los casos faltantes no dimensionan. Los datos previos de Hext se deben confirmar como factorizados.
- AE-31. Para F1554 Gr. 36/55/105 a corte directo en un plano usar Fub mínimo 58/75/125 ksi, φ de referencia 0.75 y C = 0.48, conservando la hipótesis de rosca incluida aunque se declare excluida. Factor de reparto de referencia 0.80 configurable por proyecto. Sin aumentar la capacidad por rosca excluida. Las entradas antiguas A307 sin grado y A325 quedan en revisión si se necesita anclaje. Validar con [FDOT §3.3](https://rosap.ntl.bts.gov/view/dot/26851/dot_26851_DS1.pdf#page=48), [ARDOT §5](https://ardot.gov/wp-content/uploads/2020/11/Bridge-Division-Guidelines.pdf#page=71), [WSDOT](https://wsdot.wa.gov/eesc/bridge/designmemos/Guidelines%20for%20Steel%20Bolts.htm) y el [ejemplo histórico FHWA 6.14](https://www.fhwa.dot.gov/bridge/pubs/nhi15058.pdf#page=298).
- AE-32. Informar por separado fricción, necesidad de restricción, corte del acero y alcance de la conexión en la interfaz, memoria, Excel, CSV e informe compartido. El resultado se refiere a los controles calculados. Dejar pendientes de revisión externa solicitaciones de proyecto, contacto local, interacción, flexión, anclaje al concreto y detalle sísmico. Mantener el acceso a proyectos anteriores y probar los casos límite en dimensionamiento y en móvil.

**Contrastes AE-28 a AE-32.** WSDOT 10.8 entrega 11.33 kip para una resistencia al deslizamiento de 43.12 kip. El caso CDOT arroja 1.438 in de desplazamiento equivalente al umbral de fricción. El ejemplo histórico FHWA 6.14 con dos pernos de una pulgada y Fub = 60 ksi reproduce 45.2 kip nominales y 33.9 kip con φ = 0.75 antes de la reducción por reparto. La prueba del ejemplo no asigna 60 ksi a un grado F1554. En PreBeam los pernos de 3/4 in del ejemplo F1554 Gr. 36 entregan 14.759 kip entre ambos con φ = 0.75 y reparto 0.80. Con Hext = 10 kip, H de evento extremo = 32 kip y φ del evento = 1, gobierna el evento con D/C 1.626 y hacen falta cuatro pernos por corte. Estos son casos de regresión, sin constituir un detalle constructivo.
