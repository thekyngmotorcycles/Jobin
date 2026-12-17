# UI-UNIFY-01 · Grupo Dot

Base: `development` `8c89c686dd7bb4b1f7d09bed9a7cb8dd6dc6e565` (#383). Alcance y propiedad: [plan del PR #384](https://github.com/thekyngmotorcycles/Jobin/blob/feature/ui-unify-01/docs/UI_UNIFY_01.md). Un aporte al candidato integral, sin cambios al grupo coordinador ni al grupo Codex.

| Ruta | Resultado de revisión |
| --- | --- |
| `/` (Casa) | Se homologó la descripción secundaria. Sin cambios a feed, historias, filtros, caché, enlaces ni muestras. |
| `/create` | Subtítulo de capítulo y acciones de captura con tipografía y botones compartidos. Sin cambios de captura ni borrador. |
| `/post/[id]` | Plantilla adaptable, carga y estado no disponible comunes. Sin cambios en visibilidad, comentarios ni publicación. |
| `/post/create` | Estilos comunes en campos, avisos y acciones. Mantiene contenido privado, borrador, destinatarios, confirmaciones y flujo de adjuntos. |
| `/story/[id]` | Controles compartidos de avance, regreso y estado no disponible. Mantiene el lienzo inmersivo, orden y eliminación existente. |
| `/story/create` | Plantilla de formulario, opciones de formato compartidas y botones compartidos. Conserva vista creativa, requisitos, confirmación y medios autorizados. |
| `/search` | Campo y tipografía homologados. Conserva filtros desplazables, foco, mapa y búsqueda bajo demanda. |
| `/academy` | Ya usa PageState, controles y selector compartidos. Catálogo en preparación, sin inventar contenidos. |
| `/streams` | Estado vacío de Royal Hive. Sin cambios a selección, caché ni consultas. |
| `/videos` | Tipografía de ayuda según escala Royal Hive, sin tocar colores del lienzo, controles ni reproducción. |
| `/live` | Título de campo visible con estilo compartido. Se mantienen permisos, requisitos y controles de preparación. |
| `/stream/[id]` | Pantalla de sala no disponible adaptable y título de menú de reacción homologado. La demostración permanece protegida. |
| `/work-media/[id]` | Una cabecera, estado compartido y video vertical acotado en escritorio. Conserva el permiso, renovación y ciclo de vida del reproductor. |
| `/shop` | Misma implementación que `/jshop`; se beneficia del menú común. |
| `/jshop` | El menú lateral usa la misma implementación que Perfil. Conserva accesos, catálogo, filtros y mapa. |
| `/jshop/favorites` | Conforme: usa tarjetas y estado vacío de JShop. |
| `/jshop/guide` | Títulos, jerarquía y textos de las tarjetas con estilos Royal Hive. |
| `/jshop/item/[id]` | Homologación de título, precio, vendedor y textos. Mantiene galería, favoritos, acciones por rol y ruta de contacto. |
| `/jshop/location` | Se conserva la hoja de ubicación con estilo y tokens compartidos; mapa, entrada y opciones existentes. |
| `/jshop/map` | Conforme: encabezado, acciones y estados de JShop. Sin cambios al mapa ni al servicio. |
| `/jshop/mine` | Estado vacío compartido, sin cambiar filtros ni reglas de anuncios. |
| `/jshop/publish` | Estilos de campo y títulos compartidos. Sin cambiar condiciones de publicación ni guardado. |
| `/jshop/recent` | Conforme: reaprovecha encabezado, estado, tarjetas y navegación del historial. |
| `/jshop/report` | Controles de formulario y estados comunes, conserva validación de artículo y acción de denuncia. |
| `/jshop/sale-location` | Se conserva la hoja de mapa aprobada con tokens Royal Hive; búsqueda y guardado intactos. |
| `/jshop/settings` | Conforme: filas de configuración compartidas y hoja de moneda existentes. |

No se modifican modelos, clientes de red, queries, assets, dependencias, layouts globales, temas, controles compartidos, políticas, publicaciones o SQL.

## Validación reproducible

- CI universal y pruebas unitarias de regresión de JShop, contenido, búsqueda y medios. La revisión del código confirma que no cambia la obtención de datos, la caché ni la autorización; no es una medición de rendimiento nativa.
- Usar el export web normal y el Chromium local del proyecto: `node --experimental-strip-types tests/navigation/ui-unify-dot.mjs` desde la raíz. Reutiliza los datos sintéticos y bloquea recursos externos. `--smoke` cubre todas las rutas a 320/1280 y la prueba completa añade anchuras intermedias con ambos temas. Las rutas de detalle ausente o restringido prueban el estado correspondiente, no operaciones reales.
- No se certifica reproducción de servicios remotos, cámara, galería ni teléfonos físicos con estos resultados. No requiere multivisor ni publicación.
