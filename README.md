# PreBeam 3.4.0

PreBeam reúne seis herramientas de cálculo estructural. Esta versión añade proyectos personales y de empresa, historial de versiones, guardado de copias y enlaces de consulta con gráficas. [Ver especificación](specs/cambios/proyectos.md).

Abre **PreBeam.code-workspace** en VS Code. Consulta la [guía de desarrollo local](prebeam-aashto-v3/VS-CODE.md).

## Producción

[PreBeam en Vercel](https://prebeam.vercel.app/) usa Neon PostgreSQL para cuentas, permisos, sesiones y proyectos. El despliegue con la CLI de Vercel se ejecuta desde `prebeam-aashto-v3`. Configura DATABASE_URL y PREBEAM_ADMIN_HASH en producción. El recálculo de losa y la exportación de su libro requieren la edición Windows con Excel.

## Portal local

Abre **Abrir PreBeam.cmd** con Node.js 24 o posterior. Consulta [las instrucciones del portal](LEEME-PORTAL.txt) para encontrar las credenciales y administrar permisos.

La aplicación de esta versión está en [prebeam-aashto-v3](prebeam-aashto-v3/README.md). La etiqueta `v3.0.1` incorpora la documentación de desarrollo guiado por especificaciones sobre el código de `v3.0.0`.

## Trabajar en el próximo cambio

1. Localiza el comportamiento afectado en la [especificación vigente](specs/comportamiento.md).
2. Copia la [plantilla de cambio](specs/plantilla.md) a `specs/cambios/<nombre-del-cambio>.md`. Describe el resultado que necesita el usuario y escribe los criterios de aceptación antes de modificar el código.
3. Vincula cada criterio con una tarea concreta y el módulo afectado. Resuelve las preguntas que cambien el resultado esperado antes de implementar.
4. Implementa y verifica cada criterio. Registra el caso utilizado, el resultado observado y cualquier diferencia. Actualiza la especificación vigente cuando el cambio quede integrado.
## Probar la herramienta de losa localmente

Requiere Windows, Excel de escritorio instalado y Node.js 22.12+ en la rama 22 o Node.js 24. Desde una terminal en la carpeta extraída:

```powershell
cd prebeam-aashto-v3
npm ci
npm run dev
```

Abre la dirección localhost que imprime Vite. En Puentes, selecciona **Losa, barreras, diafragmas y barandas**. Selecciona el elemento y la hoja, ajusta las entradas, pulsa **Calcular** y después **Excel** para descargar el caso como .xlsm.

La pestaña de memoria indica la celda de origen. Los momentos y cortantes que en el libro son valores fijos se editan como entradas. En Losa M(-) Voladizo, ingresa la separación S provista en pulgadas. Con cero, Av y sus verificaciones quedan pendientes. Con S positiva, pulsa Calcular para actualizar las verificaciones y exportar el caso. El libro conserva VBA y los vínculos externos. Durante el cálculo, PreBeam desactiva las macros y usa los valores guardados de los vínculos externos.

[Especificación de la herramienta](specs/cambios/losa-de-puente.md)