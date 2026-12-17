# UI-UNIFY-01 · una entrega visual integral

Base exacta: development 8c89c686dd7bb4b1f7d09bed9a7cb8dd6dc6e565 (#383). Inventario de 74 archivos de rutas (incluye redirecciones, pantallas de seguridad y demos; excluye dos layouts). No implica que cada ruta necesite cambios. Las excepciones específicas aprobadas de JCard, Live, Flash, creación de contenido y autenticación deben conservarse. Revisar cada ruta y estados/menús internos; registrar ya conforme, corregida o bloqueo concreto con evidencia. No repetir auditorías ya acreditadas cuando no haya cambiado la superficie.

## Reparto de propiedad

ChatGPT: componentes compartidos, temas, layout global, pruebas de integración y las siguientes rutas (18):
- src/app/account.tsx
- src/app/change-password.tsx
- src/app/choose-username.tsx
- src/app/index.tsx
- src/app/login.tsx
- src/app/menu/[section].tsx
- src/app/recover-account.tsx
- src/app/safety.tsx
- src/app/security-loading.tsx
- src/app/settings.tsx
- src/app/settings/[item].tsx
- src/app/settings/cierre-cuenta.tsx
- src/app/settings/cuenta.tsx
- src/app/settings/datos-personales.tsx
- src/app/settings/tipo-cuenta.tsx
- src/app/terms.tsx
- src/app/verify-identity.tsx
- src/app/verify-phone.tsx

Dot: Casa, contenido, Videos/Live/Academy, JShop y búsqueda (26 rutas):
- src/app/(tabs)/academy.tsx
- src/app/(tabs)/create.tsx
- src/app/(tabs)/index.tsx
- src/app/(tabs)/shop.tsx
- src/app/(tabs)/streams.tsx
- src/app/(tabs)/videos.tsx
- src/app/jshop.tsx
- src/app/jshop/favorites.tsx
- src/app/jshop/guide.tsx
- src/app/jshop/item/[id].tsx
- src/app/jshop/location.tsx
- src/app/jshop/map.tsx
- src/app/jshop/mine.tsx
- src/app/jshop/publish.tsx
- src/app/jshop/recent.tsx
- src/app/jshop/report.tsx
- src/app/jshop/sale-location.tsx
- src/app/jshop/settings.tsx
- src/app/live.tsx
- src/app/post/[id].tsx
- src/app/post/create.tsx
- src/app/search.tsx
- src/app/story/[id].tsx
- src/app/story/create.tsx
- src/app/stream/[id].tsx
- src/app/work-media/[id].tsx

Codex: Perfil/JCard, Panel/servicios/empresa, Mensajes/contactos, JAdmin y restantes herramientas profesionales (30 rutas):
- src/app/(tabs)/inbox.tsx
- src/app/(tabs)/profile.tsx
- src/app/certificates.tsx
- src/app/communities.tsx
- src/app/company.tsx
- src/app/connect.tsx
- src/app/creator/[id].tsx
- src/app/credential-review.tsx
- src/app/demo-profile.tsx
- src/app/employer-links.tsx
- src/app/identity-admin.tsx
- src/app/jadmin.tsx
- src/app/jcard-backgrounds.tsx
- src/app/jcard-business-backgrounds.tsx
- src/app/jcard-business-edit.tsx
- src/app/jcard.tsx
- src/app/map-presence.tsx
- src/app/message-requests.tsx
- src/app/message.tsx
- src/app/my-network.tsx
- src/app/notifications.tsx
- src/app/opportunities.tsx
- src/app/panel-module.tsx
- src/app/panel.tsx
- src/app/personal-avatar-editor.tsx
- src/app/professional.tsx
- src/app/report-profile.tsx
- src/app/reviews.tsx
- src/app/safety-review.tsx
- src/app/services.tsx

Los dos agentes trabajan desde #383 en ramas independientes, sin cambiar archivos del otro ni editar ui.tsx, social-ui.tsx, ProfileOptionsDrawer, ProfilePreferenceSwitch, ProfileSegmentedSelector, SettingsDrawer*, SettingsMenuRow, JobinLoadingGears, JAssistPanel, temas, layouts globales, DESIGN_RULES.md, tests/navigation/audit.mjs o browser.mjs; el coordinador mantiene esos archivos. Reutilizar API existente, comunicar necesidad concreta de ajuste común si aparece. Pueden editar componentes exclusivamente de su dominio y añadir pruebas con nombre propio. No publicar ni mezclar ramas hasta consolidación. No cambio de permisos, SQL, servicios, dependencias, funcionalidad, nuevas APK ni gastos.

## Criterio de aceptación

Aplicar DESIGN_RULES, no imponer una pastilla a filtros multi-select ni un drawer a confirmaciones/acciones ancladas. Mantener avisos, DEMO real, acciones/deshabilitados, formularios/validaciones, datos, sesión, seguridad, foco/scroll y comportamiento del botón atrás aprobado. En móvil 280/320, 360 y 402/440 dp; web 768/1024/1280 y ambos temas, teclado y accesibilidad. Priorizar diferencias reproducibles, no cambiar lo que ya funciona. Usar Chromium local/CI y pruebas automatizadas pertinentes, distinguir de teléfono físico. Una única integración a development y publicación autorizada, sin multivisor. Validación conjunta final tras aportes.

## Primer aporte del coordinador

Corrección del estilo serif compartido h1/h2, títulos semánticos y PageState; se mantienen tamaños aprobados y arte JCard independiente. Términos, Seguridad, Verificar teléfono e identidad migran a PageFrame con encabezado de Stack y controles compartidos, manteniendo avisos y lógica. JAssist reutiliza interruptor y drawer aprobados, sin activar IA. Incluye pruebas de regresión específicas. Resto de rutas de este grupo todavía requiere comprobación de render; no declarar entrega completa sin evidencia de los tres grupos y CI conjunto.

## Segundo aporte del coordinador

Revisión estática de las 18 rutas del grupo:
- Términos, seguridad, identidad y teléfono: cambios del primer aporte.
- Inicio y settings: redirecciones existentes, sin superficie que rediseñar.
- Menú, settings/[item], cuenta, datos personales, tipo de cuenta y cierre: PageFrame, PageState o SettingsMenuRow existentes; se conservan estados y acciones reales.
- Login, registro, selección de usuario, recuperación y cambio de contraseña: se mantiene la excepción visual de autenticación (paletas aprobadas), se ajustan objetivos táctiles y textos de ayuda/reintento sin alterar contratos ni lógica.
- security-loading: indicador compartido solo después del splash; recuperación de error accesible en una superficie centrada y adaptable.
- ProfileSegmentedSelector: reserva de 4 dp para redondeos de medición de texto, sin alterar altura, tamaño tipográfico, animación o selección. Requiere comprobar el render y desplazamiento en tamaños compactos.
- JAssist y estilos comunes: primer aporte; sin IA activada.

Pruebas estáticas añadidas al candidato. La validación de render, teclado, navegación y selector con los tres aportes reunidos sigue pendiente; no se declara prueba física ni CI de una revisión aún no ejecutada.

## Coordinación posterior — MSG-HEADER-01 (opción 3 aprobada)
Historias exclusivamente en Casa. Dot prepara el encabezado contextual de Mensajes sin logo ni creación general; título centrado, menú, búsqueda de conversaciones, nuevo mensaje, ProfileSegmentedSelector, acceso rápido Personal (favoritos y contactos frecuentes) y accesos comerciales Pendientes/Presupuestos/Seguimiento con datos reales. Mantener privacidad, filtros y JAssist; no implementar JClients en este bloque. Codex conserva propiedad de las rutas de Mensajes de UI-UNIFY-01; coordinar ramas y revisar conflictos antes de consolidar, sin sobrescribir cambios. No se afirma implementación ni se cambia la propiedad en este candidato.

## Validación de navegador consolidada
Los casos de login, recuperación, ajustes, términos, teléfono, consentimiento y seguridad se ejecutan en contextos independientes en móvil compacto/escritorio, ambos temas, sobre la misma exportación y navegador. La matriz general también registra fallos por recorrido, conserva sus aserciones y falla el CI al final si existe cualquiera. Los datos sintéticos de seguridad respetan el contrato SafetyStatus completo: el mock anterior omitía incidents y appeals, provocando un fallo al cargar el estado. Sin cambios de backend ni relajación de pruebas. Resultados del nuevo SHA pendientes.

## Consolidación de cuatro candidatos
Base común `8c89c686dd7bb4b1f7d09bed9a7cb8dd6dc6e565`. Padres #384 `df6934331ec4a779fadd3a6057317968bb4f34e7`, #385 `2f0dcfd3b2d84bf0a995fb85d901534824159ed4`, #386 `0681db8564402ffaf3bc3c6c9d218794cdbfb055`, #387 `11699dd8f8134675cd05ff0d053b881ae784f375`. Único archivo coincidente: inbox.tsx; se conserva MSG-HEADER-01 y se incorporan estados PageState, layout, tipografía, tarjetas y manejo de errores de Codex. Se conserva texto de búsqueda sin resultados. El smoke existente comprueba encabezado, ausencia de historias y búsqueda. Favoritos locales, sin totales comerciales ficticios. Evidencias de los candidatos conservadas. CI conjunto y validación física pendientes; no merge a development, publicación, SQL ni APK.
