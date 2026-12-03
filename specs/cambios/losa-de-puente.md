# Análisis de losa de puente, barreras, diafragmas y barandas

Prototipo local basado en PreBeam v3.0.1. Usa como referencia las diez hojas del libro recibido.

| Criterio | Resultado esperado | Verificación |
| --- | --- | --- |
| LP-01 | La herramienta aparece en el grupo Puentes y permite consultar las diez hojas. | Abrir la herramienta y cambiar de elemento y hoja. |
| LP-02 | Editar una constante numérica o un nivel de ensayo conserva las fórmulas. | Cambiar la resistencia del concreto en Diseño Losa, calcular y contrastar el resultado de flexión del voladizo con el libro exportado. |
| LP-03 | Las gráficas usan el caso calculado. | Contrastar las series con las celdas de momentos, cortantes, áreas, resistencia transversal y tablas θ y β de la memoria. |
| LP-04 | Excel descarga el libro completo del caso. | Comparar las diez hojas, fórmulas, gráficas y objetos de la exportación con la plantilla. |
| LP-05 | Los resultados anteriores dejan de mostrarse al editar una entrada. | Editar un valor después de calcular y comprobar que el botón Excel se desactiva hasta recalcular. |

Las constantes del libro incluyen resultados introducidos desde otros análisis. Se exponen como entradas. Se conservan las fórmulas, unidades, vínculos externos y errores del documento. Excel se automatiza con macros y actualización de vínculos desactivadas.