# JQuote F06 — persistencia y transporte candidato

Base: development `31891422` (#370), que ya contiene UI-FINAL (#369). Se reutilizan los contratos, repositorios,
editor y SQL de F01–F05 (#353). No se incluye JAdmin ni se avanza a F07.

## Qué se conecta

- Panel y Mensajes > Comercial > Servicios abren el mismo expediente y repositorio
  del participante autorizado. Se elige un profesional o una empresa en el
  buscador existente y se confirma el envío desde la hoja de solicitud.
  El proveedor debe activar recepción de forma explícita. El servidor comprueba
  elegibilidad, consentimiento, bloqueos, sesión, rol y revisión; no se cambian
  los permisos generales de Mensajes. Live y conversación directa siguen en
  vista previa hasta disponer de identificadores de origen verificables.
- Desde el expediente se inicia revisión, se actualizan estados permitidos
  y se abre el editor aprobado. El proveedor revisa una copia guardada y confirma
  el envío de una versión; la contraparte lee la misma versión y puede aceptarla
  o rechazarla. No hay contratos, pagos ni notificaciones externas.
- Nuevo presupuesto permite crear y reabrir borradores privados, con listado
  paginado y guardado explícito. Al volver o reiniciar se lee la última revisión
  confirmada por el servidor. Las ediciones sin pulsar Guardar no se conservan
  tras un cierre; no se almacena contenido de clientes en disco ni se promete
  recuperación offline. Los borradores vinculados se abren desde su expediente.
- Catálogo y plantillas privadas recuperan metadatos en lote y detalles bajo
  demanda. Solo las acciones explícitas guardan; usan la última revisión
  confirmada. Un guardado con varios módulos no es una transacción conjunta:
  ante confirmación incierta se bloquea reintentar hasta releer el catálogo.
  Aún no se publican servicios ni se activa IA.
- El cliente recibe el total sin precios por partida por defecto. La opción
  del profesional se aplica a la versión guardada por el servidor; las versiones
  anteriores no se reescriben.

## Banco de pruebas local (datos sintéticos)

La ruta F06 de este banco solo usa loopback. Para el candidato de activación
alojada (no incluida en esta prueba), consulta [JQUOTE-ACT-02](JQUOTE_ACT_02.md).
Para un Supabase local
se exige `EXPO_PUBLIC_JOBIN_JQUOTE_F06_LOCAL=1`,
`EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` (en emulador Android:
`http://10.0.2.2:54321`) y la **clave pública local** del mismo proyecto.
No usar una clave administrativa ni cambiar variables de Vercel. El perfil
de prueba Security Pilot no habilita esta configuración. Sin el opt-in continúa
la vista previa, sin llamadas JQuote.

Antes de arrancar la app de prueba, levantar una base local desechable y
aplicar las migraciones normales del repo. Después, **solo a localhost**,
aplicar estos archivos candidatos en una misma transacción, en este orden:

1. `supabase/security-review/jquote-drafts.sql`
2. `supabase/security-review/jquote-library.sql`
3. `supabase/security-review/jquote-service-cases.sql`
4. `supabase/security-review/jquote-versions.sql`
5. `supabase/security-review/jquote-rpc-candidate.sql`
6. `supabase/security-review/jquote-f06-local-capabilities.sql`

El sexto archivo añade los dos RPC de consentimiento (lectura/escritura)
y concede a `authenticated` ejecución de los diez wrappers F05 y sus entradas
privadas correspondientes. No concede acceso a tablas, no expone el esquema
`private` y no se instala por el directorio de migraciones. Este lote requiere
revisión de permisos, tarifas/límites operativos de solicitudes ya propuestos,
prueba con PostgREST y aprobación separada antes de activarlo en un entorno
alojado. Nada de los seis archivos se ejecutó contra Supabase alojado.

## Pruebas y límites

- `tests/jquote-f06-local.test.sql` ejecuta los wrappers con roles y sesiones
  sintéticos en PostgreSQL, incluye una solicitud real en la base, recepción,
  guardado y reapertura, dos versiones, aceptación y rechazo, aislamiento
  de una tercera cuenta, biblioteca privada, deduplicación y precios ocultos.
  Revierte las modificaciones al terminar. El CI lo ejecuta desde
  `tests/database.test.sql`.
- `tests/jquote-f06-session.test.ts` comprueba que el transporte solo se habilita
  en la base de pruebas local, el límite y la proyección del listado privado
  y la conexión con la credencial de la sesión exacta. La prueba F05 del flujo
  compuesto se conserva.
- Supabase alojado, dispositivos físicos, gastos, nueva APK, OTA y
  publicación quedan fuera de este candidato. La recepción funciona en la
  bandeja al volver a consultarla; no se habilitaron procesos nuevos de
  notificación ni suscripciones en tiempo real.

### Repetir el recorrido HTTP con PostgreSQL persistente

El [banco HTTP local](validation/jquote-f06/transport.mjs) ejecuta el cliente SDK
y el adaptador real contra un puente HTTP de pruebas enlazado exclusivamente a
`127.0.0.1`. El puente recibe únicamente credenciales sintéticas de tres actores
y ejecuta los RPC reales con rol autenticado en PostgreSQL (PGlite). Cierra y
reabre la base física temporal antes de recuperar un borrador y una plantilla
y terminar el envío y la decisión. No sustituye una prueba del gateway
PostgREST real.

Después de `npm ci` en el repo, instala el motor de pruebas sin modificar sus
dependencias y ejecuta el recorrido:

```sh
scratch="$(mktemp -d)"
npm install --prefix "$scratch" --no-package-lock @electric-sql/pglite@0.6.3
JQUOTE_PGLITE_DIR="$scratch" node --experimental-strip-types docs/validation/jquote-f06/transport.mjs
```
