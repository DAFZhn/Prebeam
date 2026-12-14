# Ajuste visual de PreBeam

Versión 3.5.0.

Objetivo. Dar continuidad visual al catálogo, cuentas, administración, proyectos, informes y las seis herramientas. Evaluar Astryx y adoptar detalles compatibles con la identidad actual. Mantener los cálculos, permisos, datos, exportaciones y flujos existentes.

## Criterios de aceptación

- CA-01. Catálogo, proyecto e informes comparten tipografía, paleta, iconografía y jerarquía con las herramientas.
- CA-02. Navegar con teclado muestra un foco claro. Las interacciones respetan la preferencia de movimiento reducido.
- CA-03. Formularios, navegación y acciones se adaptan al móvil. Tablas y barras anchas conservan el desplazamiento interno.
- CA-04. Probar servidor local, compilación, tipos, pruebas del portal y capturas de escritorio y móvil. Documentar hallazgos y pendientes sin publicar.

Validación local. Compilación, TypeScript y tres pruebas del portal correctas. Capturas de ejemplo de catálogo, acceso, administración, proyectos y herramientas. Revisar los casos restantes en CONTINUAR.md antes de publicar.

## Segunda revisión · 14 de diciembre

- CA-05. A 320, 768 y 1440 px, los nombres de usuario y empresa se leen completos en su ficha. El equipo muestra cupos, rol y estado sin desbordar el panel.
- CA-06. La cabecera de un proyecto compartido admite títulos largos. El índice y las tablas permiten recorrer el informe con teclado y el foco permanece visible.
- CA-07. Con movimiento reducido, el portal y las gráficas compartidas se consultan sin animación de entrada. El catálogo con permisos parciales conserva las restricciones.

CA-05 usa el estado de activación y la vigencia para distinguir cuentas activas, vencidas e inactivas. La vista de equipo solo muestra el estado del integrante, sin exponer fechas ni ampliar permisos.

Segunda revisión completada en local. CA-05 a CA-07 comprobados con datos ficticios en Edge a 320, 768 y 1440 px. Las cuatro pruebas del portal, compilación y tipos pasaron.

CA-08. En la portada sin sesión, la navegación muestra solo Ingresar. Catálogo sigue disponible con sesión y en las otras páginas públicas.
