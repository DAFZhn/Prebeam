# Papelera de proyectos y cálculos

Versión 3.5.0.

## Alcance

En Proyectos, el propietario administra sus proyectos personales y el administrador interno los de su empresa. Los colaboradores mantienen sus permisos de lectura o edición. Quitar un cálculo afecta solo a ese trabajo y sus versiones, nunca a la herramienta del catálogo.

## Criterios de aceptación

- CA-01. Cada eliminación identifica el elemento en una advertencia cancelable. El elemento sale de los listados, la apertura, el guardado y la consulta pública. Una pestaña antigua no puede actualizarlo.
- CA-02. La papelera separa cuenta personal y empresa. Muestra tipo, proyecto de origen, quién eliminó y cuándo vence en hora de Honduras. Restaurar recupera los identificadores y el historial, también el acceso previo según los permisos actuales.
- CA-03. Cada elemento tiene su propio plazo de 168 horas. Si el proyecto se elimina después de un cálculo, este conserva su plazo y se restaura por separado después del proyecto.
- CA-04. Desde el vencimiento se impide restaurar. La limpieza física elimina registros y versiones en cascada. Ejecución local al arrancar y periódica, y en la nube mediante tarea programada y al consultar la papelera.
- CA-05. Vaciar requiere confirmación irreversible con el ámbito y cantidad. Si la lista cambió mientras se confirmaba, no eliminar elementos nuevos. No mezclar proyectos personales con empresariales.
- CA-06. Revisar a 320, 768 y 1440 px, con teclado, Escape y movimiento reducido. Probar autorización en servidor, aislamiento, enlaces, historial y límite exacto de siete días. No publicar sin autorización.

Resultado en local. Las pruebas de SQLite incluyen vencimiento, cascada, historial, enlaces y aislamiento de ámbitos. Edge verificó diálogos, cancelación con Escape, restauración y vaciado con datos sintéticos a 320, 768 y 1440 px. Impeccable revisó la composición y se adoptó el patrón AlertDialog de Astryx con diálogos nativos. En Vercel la tarea diaria requiere CRON_SECRET. Si falta el secreto, se rechaza la solicitud. El límite de restauración se comprueba también en el servidor al consultar o restaurar.
