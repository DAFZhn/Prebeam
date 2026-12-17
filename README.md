# PreBeam 3.8.0

[Apoyos elastoméricos](specs/cambios/apoyos-elastomericos.md) incorpora comprobaciones de giro en ambos ejes, deformaciones, placas y levantamiento con y sin tránsito. Separa la fricción en servicio de las fuerzas horizontales de resistencia y evento extremo. La memoria, el informe compartido y las exportaciones muestran los resultados y las verificaciones pendientes.

**Al abrir cálculos anteriores**, revisa que Hext represente la envolvente horizontal factorizada de resistencia por apoyo y completa las acciones de servicio y evento extremo por separado. El cálculo de anclajes cubre el corte del acero en los casos admitidos. La conexión completa requiere revisión del ingeniero responsable con los planos y la normativa del proyecto.

## Cambios anteriores

[Losa y elementos de puente](specs/cambios/losa-de-puente.md) distingue impactos interiores y extremos en barreras, analiza seis modos de barandas con postes y permite configurar los factores de carga y resistencia. Incluye comprobaciones de transferencia, anclajes y flexión del voladizo para Evento extremo II y Resistencia I. El informe compartido y el XLSM de diez hojas reflejan los nuevos cálculos.

Los resultados son parciales. Cuando faltan datos del detalle o acciones de proyecto, la comprobación correspondiente queda pendiente. Se requiere revisión del ingeniero responsable con la edición contractual y los planos aprobados. Los cálculos estáticos no acreditan MASH.

En [Apoyos elastoméricos](specs/cambios/apoyos-movil.md), la vista móvil muestra la barra D/C completa junto con la demanda, la capacidad y el estado de cada verificación. Las tres pestañas y los botones de acción se distribuyen en dos filas.

La portada sin sesión muestra únicamente **Ingresar** en la barra de navegación. **Catálogo** sigue disponible en las demás páginas y al iniciar sesión.

PreBeam reúne seis herramientas de cálculo estructural. La [papelera](specs/cambios/papelera.md) permite restaurar proyectos y cálculos con su historial durante siete días. Las papeleras personales y de empresa se vacían por separado. Esta versión también mejora la [navegación y la presentación](specs/cambios/ajuste-visual.md) de las seis herramientas.

Abre **PreBeam.code-workspace** en VS Code. Consulta la [guía de desarrollo local](prebeam-aashto-v3/VS-CODE.md).

## Producción

[PreBeam en Vercel](https://prebeam.vercel.app/) usa Neon PostgreSQL para cuentas, permisos, sesiones y proyectos. El despliegue con la CLI de Vercel se ejecuta desde `prebeam-aashto-v3`. Configura DATABASE_URL, PREBEAM_ADMIN_HASH y CRON_SECRET en producción. La limpieza diaria de elementos vencidos está programada a las 08:00 UTC. La [herramienta de losa](specs/cambios/losa-de-puente.md) calcula en TypeScript y genera el XLSM desde la plantilla autenticada. Excel de escritorio se utiliza para las pruebas de contraste.

## Portal local

Abre **Abrir PreBeam.cmd** con Node.js 24 o posterior. Consulta [las instrucciones del portal](LEEME-PORTAL.txt) para encontrar las credenciales y administrar permisos.

La aplicación de esta versión está en [prebeam-aashto-v3](prebeam-aashto-v3/README.md). La etiqueta `v3.0.1` incorpora la documentación de desarrollo guiado por especificaciones sobre el código de `v3.0.0`.

## Trabajar en el próximo cambio

1. Localiza el comportamiento afectado en la [especificación vigente](specs/comportamiento.md).
2. Copia la [plantilla de cambio](specs/plantilla.md) a `specs/cambios/<nombre-del-cambio>.md`. Describe el resultado que necesita el usuario y escribe los criterios de aceptación antes de modificar el código.
3. Vincula cada criterio con una tarea concreta y el módulo afectado. Resuelve las preguntas que cambien el resultado esperado antes de implementar.
4. Implementa y verifica cada criterio. Registra el caso utilizado, el resultado observado y cualquier diferencia. Actualiza la especificación vigente cuando el cambio quede integrado.
## Probar la herramienta de losa localmente

Requiere Node.js 22.12+ en la rama 22 o Node.js 24. Desde una terminal en la carpeta extraída:

```powershell
cd prebeam-aashto-v3
npm ci
npm run dev
```

Abre la dirección localhost que imprime Vite. En Puentes, selecciona **Losa, barreras, diafragmas y barandas**. Selecciona el elemento y la hoja, ajusta las entradas, pulsa **Calcular** y después **Excel** para descargar el caso como .xlsm.

La pestaña de memoria indica la celda de origen. Los momentos y cortantes que en el libro son valores fijos se editan como entradas. En Losa M(-) Voladizo, ingresa la separación S provista en pulgadas. Con cero, Av y sus verificaciones quedan pendientes. Con S positiva, pulsa Calcular para actualizar las verificaciones y exportar el caso. El navegador rellena la plantilla conservando sus fórmulas, gráficos y VBA sin ejecutar macros. Excel de escritorio solo se necesita para contrastar el recálculo del libro.

[Especificación de la herramienta](specs/cambios/losa-de-puente.md)