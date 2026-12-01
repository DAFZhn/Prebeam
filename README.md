# PreBeam 3.0.1

La aplicación de esta versión está en [prebeam-aashto-v3](prebeam-aashto-v3/README.md). La etiqueta `v3.0.1` incorpora la documentación de desarrollo guiado por especificaciones sobre el código de `v3.0.0`.

## Trabajar en el próximo cambio

1. Localiza el comportamiento afectado en la [especificación vigente](specs/comportamiento.md).
2. Copia la [plantilla de cambio](specs/plantilla.md) a `specs/cambios/<nombre-del-cambio>.md`. Describe el resultado que necesita el usuario y escribe los criterios de aceptación antes de modificar el código.
3. Vincula cada criterio con una tarea concreta y el módulo afectado. Resuelve las preguntas que cambien el resultado esperado antes de implementar.
4. Implementa y verifica cada criterio. Registra el caso utilizado, el resultado observado y cualquier diferencia. Actualiza la especificación vigente cuando el cambio quede integrado.