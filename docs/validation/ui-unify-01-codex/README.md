# UI-UNIFY-01 · Grupo Codex

Base de desarrollo `8c89c68` (#383). Reparto de [#384](https://github.com/thekyngmotorcycles/Jobin/pull/384). Se modificaron 21 archivos de ruta y 12 componentes internos. Dos rutas más heredan el cambio de su componente. Las siete restantes ya cumplían.

## Evidencia de Chromium

Capturas de la exportación web de esta rama, con datos sintéticos y conexiones externas interceptadas. Se simula una entrada de historial después de resolver la sesión, por lo que puede faltar el botón de retorno de una pila real. NAV-TEST cubre recorridos con pila y regreso. La consolidación deberá verificar también los cambios compartidos de #384.

| Vista y tamaño en píxeles CSS | Royal Hive Light | Royal Hive Dark |
|---|---|---|
| Menú visitante · 280 × 520 | ![Menú claro](visitor-light.jpg) | ![Menú oscuro](visitor-dark.jpg) |
| Solicitudes · 320 × 569 | ![Bandejas claras](message-requests-light.jpg) | ![Bandejas oscuras](message-requests-dark.jpg) |
| JCard personal · 360 × 780 | ![Editor claro](professional-light.jpg) | ![Editor oscuro](professional-dark.jpg) |
| Panel · 402 × 874 | ![Contenido claro](panel-module-light.jpg) | ![Contenido oscuro](panel-module-dark.jpg) |
| Empresa · 768 × 1024 | ![Empresa clara](company-light.jpg) | ![Empresa oscura](company-dark.jpg) |
| Notificaciones · 1280 × 900 | ![Avisos claros](notifications-light.jpg) | ![Avisos oscuros](notifications-dark.jpg) |
| Verificaciones · 1280 × 900 | ![JAdmin claro](identity-admin-light.jpg) | ![JAdmin oscuro](identity-admin-dark.jpg) |

## Inventario y estados revisados

Cada ruta corresponde a su archivo en `src/app`. Las rutas Perfil y Mensajes viven en `(tabs)`.

| Ruta | Resultado | Comprobación o excepción |
|---|---|---|
| /inbox | Corregida | Personal, Comercial y filtro JShop. Se mantiene la vista dividida. |
| /profile | Corregida | Mi red, contactos, error de carga sin vacío simultáneo, búsqueda de Wallet, edición y permisos del perfil. |
| /certificates | Corregida | Formulario, mis solicitudes sin documentos y advertencia sobre acreditación. |
| /communities | Corregida | Filtro de ciudad y adhesión de ejemplo con aviso DEMO. |
| /company | Corregida | Cuenta de empresa, sellos, tipo de organización y equipo sin empleados. |
| /connect | Conforme | Enlace antiguo a /streams. |
| /creator/[id] | Corregida | Perfil no disponible en la exportación con los ejemplos desactivados. |
| /credential-review | Conforme | Pestaña de acreditaciones, fila de expediente y decisión sintética. |
| /demo-profile | Corregida | Fuera de desarrollo redirige a Perfil. Vista de ejemplo revisada en código. |
| /employer-links | Corregida | Búsqueda, confirmaciones de vínculo y limpieza al salir. |
| /identity-admin | Conforme | Lista, detalle y decisión. Se conserva la comprobación de sesión. |
| /jadmin | Conforme | Resumen, permisos independientes, menú, denegación y MFA sintético. |
| /jcard-backgrounds | Corregida | Material, acabado, grabado, tipografía y acción de aplicar. |
| /jcard-business-backgrounds | Heredada | Mismo editor de apariencia con la cara de negocio. |
| /jcard-business-edit | Corregida | Acordeones, estado de carga y consentimiento explícito. |
| /jcard | Corregida | Perfil ajeno, menú lateral, acciones de seguridad y cierre con Escape. |
| /map-presence | Corregida | Cuenta sin profesión y zona oculta con dos tipos disponibles. Se conserva la aproximación de coordenadas. |
| /message-requests | Corregida | Solicitudes, Spam y apertura y cierre de privacidad. |
| /message | Heredada | ConversationPane conserva el cierre propio y muestra un aviso ante un enlace inválido. |
| /my-network | Conforme | Enlace antiguo a /notifications. |
| /notifications | Corregida | Todas, Sistema, acción deshabilitada y lista virtualizada sin avisos. |
| /opportunities | Corregida | Búsqueda y contactos sin invitaciones. |
| /panel-module | Corregida | Administrador de contenido, Publicaciones, Videos y Flashes, Lives. Los períodos siguen siendo filtros. |
| /panel | Conforme | Cuenta personal, herramientas de gestión, ingresos y regreso. Equipo requiere autorización. |
| /personal-avatar-editor | Corregida | Permiso denegado en web. Recorte, álbum y gestos requieren dispositivo. |
| /professional | Corregida | Acordeones de idiomas y formación, especialidades y privacidad. |
| /report-profile | Corregida | Motivos, teclado desde detalles hasta adjuntos y advertencia de privacidad. |
| /reviews | Corregida | Requisitos de cuenta, búsqueda de empresa y controles de valoración. |
| /safety-review | Conforme | Denuncia de consulta, denuncia laboral y apelación. Se conservan menú y filtros de revisión. |
| /services | Corregida | Ciudad, catálogo de ejemplo, aviso DEMO y disponibilidad sin cobro. |

## Reproducción

Con las dependencias ya instaladas de Jobin y NAV-TEST, desde la raíz del repositorio y con Chromium local disponible se puede reutilizar una única exportación web.

```sh
npm run export:web
node --experimental-strip-types tests/navigation/audit.mjs --smoke
UI_EVIDENCE_DIR=/tmp/jobin-ui node --experimental-strip-types tests/navigation/ui-unify-codex.mjs
```

La prueba del grupo comprueba destino, contenido de referencia, ausencia de errores de página y ancho del documento a 280, 320, 360, 402, 440, 768, 1024 y 1280, en ambos temas. Reutiliza cada vista al redimensionar. Son 496 combinaciones de estado, ancho y tema al incluir el segundo estado de Mapa. En los extremos prueba además interacciones seleccionadas con puntero, Escape y Tab, selección accesible y tamaño de las pestañas. Los casos de Node se ejecutan con la suite habitual. El recorrido completo queda disponible bajo demanda para evitar otra exportación o duplicar el recorrido de CI.

El inventario combina revisión de código y recorridos sintéticos. Las imágenes del mapa se sustituyen localmente. Quedan fuera las operaciones reales, los adjuntos privados, la galería nativa, los gestos físicos, el teclado virtual y la medición en hardware Android e iOS.
