# PreBeam en VS Code

1. Abre PreBeam.code-workspace con Archivo → Abrir área de trabajo desde archivo.
2. Usa Node.js 24 o posterior. En una instalación nueva, selecciona Terminal → Ejecutar tarea → PreBeam · Instalar dependencias una sola vez.
3. Pulsa Ctrl + Mayús + B para compilar e iniciar. Espera «PreBeam disponible» y abre http://localhost:5173 con Ctrl + clic.
4. Usa tu cuenta local. En el primer inicio las credenciales se generan en %LOCALAPPDATA%\PreBeam-Portal\primer-acceso.txt. Esa carpeta conserva los datos locales, separados de producción.
5. Para detener el servidor, pulsa Ctrl + C en su terminal. Para aplicar cambios, vuelve a iniciar con Ctrl + Mayús + B. Si el código sigue igual, usa Terminal → Ejecutar tarea → PreBeam · Abrir última compilación.

## Dónde trabajar

- **src/tools** contiene las seis herramientas, sus pantallas y motores.
- **src/components** contiene los componentes compartidos y la barra de proyectos.
- **portal** contiene el catálogo, las cuentas, los permisos, los proyectos y los informes públicos.
- **api** contiene la entrada de Vercel.
- **local** contiene la integración con Excel de escritorio para losas.
- **Especificaciones** reúne las decisiones funcionales y criterios de revisión.

Para ejecutar pruebas usa Terminal → Ejecutar tarea → PreBeam · Ejecutar pruebas. Estas tareas trabajan en local y no publican cambios.
