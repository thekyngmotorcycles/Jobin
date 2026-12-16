# JADMIN-UI-01 · Opción 3 híbrida contextual

Organización visual aprobada por el propietario el 15-12-2026. SVG
de referencia: `01-panel-movil.svg`, `02-navegacion-contextual.svg`
y `03-escritorio.svg`. La geometría y colores vienen de Royal Hive
y del diseño responsive aprobado de Jobin, no de los SVG.

- **Móvil y tableta:** JAdmin conserva las cifras verificadas de alertas y
  pendientes. Las tarjetas llevan directamente al módulo; Identidad y
  Acreditaciones se alternan en su cabecera. Moderación usa un selector de
  cuatro secciones. Al seleccionar un expediente, se abre un detalle con un
  regreso a la lista, sin otra barra inferior. Identidad distingue estados
  y el historial de decisiones; Acreditaciones muestra el historial por estado.
- **Escritorio:** navegación global DESKTOP-UI, barra lateral administrativa
  y lista/detalle simultáneos según el espacio medido. La navegación, las
  autorizaciones, los datos y las decisiones usan la misma implementación
  móvil. Al reducir ancho, se conserva el patrón contextual de una superficie.
- Solo se ofrecen Verificaciones y Moderación según las capacidades
  existentes. Usuarios, Finanzas, Infraestructura y Administradores quedan
  reservados en el catálogo previo, sin rutas nuevas ni acciones ficticias.
  La superficie de MFA usa el mismo tema del panel; no cambia el flujo.
- Sin consultas de expedientes desde el resumen. El historial de identidad
  y las denuncias generales se consultan solo al abrir sus secciones. Los
  otros tres apartados de Moderación comparten el RPC existente, que devuelve
  las tres colas en una sola lectura. Las decisiones y vistas privadas siguen
  entrando por los adaptadores y guardas previos. No se habilita la vista
  audiovisual si el servicio no está disponible.
- Etiquetas de navegación, estados y tipos de documento en español, el idioma
  actual de la interfaz. No se añade un sistema de idioma paralelo: la
  configuración general de Idioma aún no permite seleccionar otro idioma.

## Prueba focalizada

Tras exportar localmente, ejecutar
`node --experimental-strip-types tests/navigation/audit.mjs --jadmin`
con Chromium. El banco usa casos sintéticos e intercepta toda conexión al
servidor. Comprueba el rediseño, filtros, selección, permisos, decisiones
preexistentes, MFA y tamaños equivalentes en Royal Hive Light/Dark.
El navegador y las exportaciones no sustituyen la validación física de
Jelly 2, Galaxy S22 e iPhone 17, pendiente de una entrega autorizada.

Sin cambios de lógica de MFA, Owner, permisos, JQuote, SQL, Supabase,
dependencias, APK ni publicaciones.

## JADMIN-FIX-01: correcciones tras validar en Android

- Perfil y JAdmin comparten el mismo modal lateral de opciones, con cierre por botón, fondo y retroceso del modal. El listado, detalle y desplazamiento quedan detrás sin cambiar de posición. Identidad y Acreditaciones usan la pastilla de Perfil y muestran solo las secciones autorizadas.
- Los filtros y botones conservan los controles Royal Hive compartidos; los formularios y estados vacíos usan los estilos de campo y `PageState`. La consulta de visibilidad del acceso empieza al enfocar Perfil con el alcance de sesión disponible, sin esperar el menú ni cargar expedientes. Es de memoria en la pantalla: otro inicio de sesión no puede reutilizar el resultado. La guarda de la ruta, MFA y cada permiso del servidor permanecen independientes.
- Sin cambios en pestañas globales ni en NAV-BACK-01 (#381), SQL, Supabase, Owner o JQuote. La prueba física del candidato requiere una entrega posterior autorizada.
