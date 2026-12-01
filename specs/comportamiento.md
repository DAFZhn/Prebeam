# Comportamiento vigente de PreBeam

Base documental de `v3.0.1`, trazada al código de `32c7faa`. Los siguientes escenarios describen cómo comprobar el comportamiento. Su inclusión no certifica resultados de ingeniería.

| ID | Comportamiento | Caso de aceptación | Implementación |
| --- | --- | --- | --- |
| NAV-01 | El registro reúne cortante, viga continua y AASHTO. | Al resolver un identificador desconocido, el registro devuelve la herramienta de cortante. | [Registro](../prebeam-aashto-v3/src/tools/registry.ts) |
| COR-01 | Cortante calcula resultados por sección para una viga simplemente apoyada. | Cargar el ejemplo muestra resultados por sección. Restablecer los datos muestra el estado de entradas incompletas. | [Herramienta](../prebeam-aashto-v3/src/tools/shear/ShearTool.tsx), [motor](../prebeam-aashto-v3/src/lib/calc.ts) |
| CON-01 | Viga continua analiza varios tramos y presenta reacciones y envolventes. | Con el ejemplo cargado, cambiar la longitud de un tramo a otro valor positivo recalcula los resultados. Deshacer recupera la geometría y los resultados originales. | [Herramienta](../prebeam-aashto-v3/src/tools/continuous/ContinuousTool.tsx), [motor](../prebeam-aashto-v3/src/tools/continuous/engine.ts) |
| AAS-01 | El módulo de puente analiza una viga pretensada con carga HL-93. | Cargar el ejemplo permite consultar los resultados de flexión y cortante y abrir la memoria del mismo caso. | [Herramienta](../prebeam-aashto-v3/src/tools/aashto/AashtoTool.tsx), [motor](../prebeam-aashto-v3/src/tools/aashto/engine.ts) |
| HIS-01 | Las herramientas admiten deshacer, rehacer y autoguardado local. | Editar un valor, deshacer y rehacer recupera el valor editado. Al recargar con almacenamiento disponible, la herramienta recupera la entrada guardada. | [Historial](../prebeam-aashto-v3/src/lib/history.ts) |
| XLS-01 | Cada herramienta exporta el caso calculado a Excel. | Con un ejemplo válido, exportar y abrir el XLSX. Contrastar un dato de entrada y un resultado con los mostrados para ese caso, considerando el redondeo de presentación. | [Cortante](../prebeam-aashto-v3/src/tools/shear/exportXlsx.ts), [continua](../prebeam-aashto-v3/src/tools/continuous/exportXlsx.ts), [AASHTO](../prebeam-aashto-v3/src/tools/aashto/exportXlsx.ts) |

Para especificar cambios numéricos, anotar las entradas con sus unidades, la referencia del valor esperado y la tolerancia antes de modificar el motor.