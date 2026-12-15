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
