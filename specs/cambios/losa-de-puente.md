# Losa y elementos de puente

La revisión local posterior a 3.5.2 conserva las diez hojas, el historial, las gráficas y el XLSM. El cálculo en pantalla debe funcionar sin Excel. La plantilla XLSM se descarga con autorización y se rellena en el navegador. Excel para Windows se mantiene para el contraste. Las solicitaciones introducidas son externas, sin redistribución automática.

| Caso | Criterio de aceptación |
| --- | --- |
| LP-01 | Consultar las diez hojas. Cambiar un dato invalida gráficos, memoria y exportación anteriores. |
| LP-02 | La separación entre vigas entra en ft. Con 4.92 ft las franjas miden 4.8727 y 5.23 ft. El peralte útil positivo queda dentro del espesor. |
| LP-03 | Comparar Av en in² por separación en voladizo, ambos diafragmas, viga y poste. Comprobar por separado mínimos aplicables, separación máxima y resistencia. S nula no genera aprobación. |
| LP-04 | Voladizo E126 = 60 kip, F117 = 5 in, una rama de 0.11 in² falla. Con S = 12 in debe advertirse el exceso. C109 sigue a F117. |
| LP-05 | El poste de ejemplo falla por separación y área. Su Rw de muro continuo es solo una referencia. No certificar postes ni impactos por comparación con Ft. |
| LP-06 | Variar el material de la barrera no modifica Vc en los diafragmas. Eliminar dependencias de libros externos, reparar C61, C62 y distribución con unidades coherentes. |
| LP-07 | Contrastar motor local y Excel, incluidos casos editados. Mantener las diez hojas y objetos de la plantilla. Señalar errores y condiciones pendientes de revisión en interfaz y memoria. |

El alcance es una revisión parcial de la plantilla, sin certificación integral. No se adoptan por defecto acciones de choque nuevas, distribución automática, ensayos de impacto ni una edición contractual nueva.

## Criterios y pruebas

- Se conservan los parámetros del modelo, con concreto de peso normal, estribos verticales y φ = 0.90. Para ambas piezas de la baranda se conserva fyt de 40 ksi. La comprobación de Av se hace por separación. Los estados son parciales.
- El modelo de distribución supone refuerzo principal perpendicular al tránsito y usa la luz libre como referencia. Confirmar la luz efectiva en el proyecto. La interacción en la barrera conserva el acero inferior supuesto y la sección de la plantilla.
- Las revisiones anteriores se recalculan con el motor actual, sin modificar sus entradas históricas. Si existe una S antigua en C109 se prioriza F117. Los enlaces de consulta indican el recálculo.
- Desde la carpeta de la aplicación, ejecutar `node --test portal/deck.test.mjs`. Contrastar los valores tras abrir el XLSM en Excel con macros deshabilitadas. La plantilla y las fórmulas en local/model.json deben actualizarse juntas.

## Referencias técnicas

- [Franjas equivalentes, WisDOT, capítulo 17](https://wisconsindot.gov/dtsdManuals/strct/manuals/bridge/ch17.pdf#page=47)
- [Distribución, FHWA B.14](https://www.fhwa.dot.gov/bridge/concrete/hif22031.pdf#page=145)
- [Cortante y refuerzo mínimo, FHWA](https://www.fhwa.dot.gov/resourcecenter/teams/structures-geotechnical-hydraulics/MCFT_for_Load_Rating_Examples.pdf#page=42)
- [Espaciamiento, ejemplo FHWA](https://www.fhwa.dot.gov/bridge/lrfd/pscus057.cfm)

## Impacto y distribución · 3.7.0

- LP-08. Distinguir en barrera el tramo interior del extremo o junta, con la misma sección supuesta. Calcular Lc y Rw con y sin la reducción de desarrollo de la plantilla. Limitar el acero considerado al provisto. Comparar el mínimo con Ft. Identificar la transferencia interior como parcial.
- LP-09. En baranda separar el muro de referencia del sistema de postes. Solicitar Mp y Pp justificados. Con cero dejar pendiente, con Lt > L señalar revisión del modelo. Comparar los seis primeros modos del ejemplo de ADOT, identificar el menor y advertir del alcance limitado.
- LP-10. Permitir Se en pies entre luz libre y separación para el modelo de vigas paralelas. Con cero identificar explícitamente el uso provisional de la luz libre. Señalar la necesidad de actualizar acciones al cambiar geometría.
- LP-11. Verificar ejemplos publicados, casos pendientes e insuficientes, paridad de la plantilla y recálculo en informes compartidos. Conservar las diez hojas y los objetos del XLSM.
- Quedan por confirmar edición contractual, jurisdicción, tabla TL, sección real, discontinuidades, desarrollo, conexiones, transferencia en extremos y combinaciones de voladizo. Las acciones externas se aportan por separado. Sin acreditación MASH.

### Fuentes de contraste

- [FHWA, capítulo 7, mecanismos de muro](https://rosap.ntl.bts.gov/view/dot/43721/dot_43721_DS1.pdf#page=1579)
- [ADOT, ejemplo 4 de postes y travesaños](https://azdot.gov/sites/default/files/2023-05/appendix_a_example_1_4.pdf#page=18)
- [ADOT, ejemplo de luz efectiva](https://azdot.gov/sites/default/files/2026-03/section-9-decks-and-deck-systems-030326.pdf#page=4)
- [CDOT, ejemplo de casos de carga de voladizo](https://www.codot.gov/programs/bridge/bridge-manuals/design_manual/cdot_bridge_design_manual_2024_02.pdf#page=380)

## Transferencia, anclaje y combinaciones · 3.7.0

- LP-12. La barrera transmite T = Rw / (Lc + kH) y M = TH, con k = 2 en interior y 1 en junta. Usar la mayor demanda de la sección completa y la ajustada, sin reducirla por falta de desarrollo. Verificar por separado las dos posiciones. El reparto longitudinal de FL se documenta por posición. Sin ancho comprobado, solo se informa el límite inferior transversal.
- LP-13. Comparar cortante resultante y resistencia de interfaz con límites K1 y K2 y factor φ. Comprobar Avf mínimo y desarrollo del gancho de 90°, aplicando los mínimos después de los modificadores. Distinguir profundidad estimada, proyección medida y cola recta. Nunca asumir anclaje adecuado por una dimensión teórica.
- LP-14. La baranda recibe reacciones por poste, ancho de reparto y resistencias de diseño de la conexión. Revisar cortante resultante, momento en la base y transferencia vertical con punzonamiento por separado. Sin detalle, dejar pendientes los modos afectados. No extrapolar del muro continuo.
- LP-15. Formar por separado Evento extremo II horizontal y vertical, y Resistencia I. γ y φ configurables por sistema. Usar magnitudes desfavorables por pie en la sección evaluada, sin sumar camión al choque ni volver a factorizar el caso de grúa. Usar acero propuesto y peralte del voladizo. La interacción lineal es un filtro preliminar. No equivale al diagrama completo de la sección.
- LP-16. Ejemplos independientes, sensibilidad a factores, pendientes, datos imposibles, paridad Excel, visualización móvil, gráficas e informe de solo lectura. Sin edición ni detalle aprobados, todos los estados favorables siguen siendo parciales.

Referencias para comparación, sin adopción contractual

- [WSDOT, capítulo 10, transferencia en extremos e interior](https://wsdot.wa.gov/publications/manuals/fulltext/M23-50/M23-50.15Complete.pdf#page=990)
- [CDOT, ejemplo 6.4, cargas de colisión](https://www.codot.gov/programs/bridge/bridge-manuals/design_manual/cdot_bridge_design_manual_2024_02.pdf#page=381)
- [FHWA, factores de Resistencia I](https://www.fhwa.dot.gov/bridge/Lrfd/pscus053.cfm)
- [MnDOT, desarrollo de ganchos](https://www.dot.state.mn.us/bridge/lrfd/LRFD-Manual-2018-10-30.pdf#page=815) y [dimensiones de gancho](https://www.dot.state.mn.us/bridge/pdf/lrfdmanual/transmittal/2016-03transmittal.pdf#page=46)
