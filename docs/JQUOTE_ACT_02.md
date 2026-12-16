# JQUOTE-ACT-02 · Conexión al piloto alojado

Base: #373 en `development` (`73421fca9`). Sin rediseño ni cambios de JAdmin.
ACT-01 verificó PostgREST, consentimiento, persistencia, recepción y decisiones
entre participantes, y ocultación de partidas por defecto. Este candidato no cambia
esas operaciones; prueba el nuevo punto de entrada y el control de activación.

- Mismo JS para Android y web. Conserva la ruta F06 local. La selección alojada
  requiere `EXPO_PUBLIC_JOBIN_JQUOTE_HOSTED=1` en la exportación, y únicamente
  `https://nwiimdmtddjquwxtjxmw.supabase.co` (origen de Jobin en
  `src/lib/backend-config.ts`); nunca el proyecto Security Pilot de la app.
  Si se configura una URL explícita, debe ser exactamente ese origen. Se usa
  la clave pública del mismo proyecto y la sesión individual existente, nunca
  una clave de servicio. Sin el flag, no hay consulta JQuote alojada.
- Al abrir la superficie, volver a la ruta o recuperar foco se verifica la
  sesión y se hace una petición `jobin_jquote_available()` no reintentada y
  con cancelación. Los eventos simultáneos de foco/visibilidad cuentan una vez.
  Tras una respuesta `true` se vuelve a comprobar la sesión exacta. La vista
  previa queda o vuelve con `false`, error, cuenta cambiada o check cancelado.
  No hay polling ni comprobaciones fuera de las superficies JQuote.
  La reapertura recupera solo datos que el servidor confirmó al guardar.
- El SQL de control de ACT-01 se conserva byte a byte fuera de migraciones
  automáticas. Los modos no sustituyen los permisos de sesiones, consentimiento
  y participantes. `off` es el modo inicial. `pilot` requiere dos cuentas en
  lista para operaciones compartidas. `on` amplía elegibilidad, no visibilidad
  de expedientes. Los procedimientos piloto y pausa no borran presupuestos.

## Ejecución local reproducible

Con PostgreSQL 17, PostgREST 16.8 y dependencias existentes (`npm ci`):
`bash docs/validation/jquote-act-02/run-local.sh`. Levanta una base UTF-8
desechable y un PostgREST real en loopback, aplica el lote y reutiliza los
actores/rol SQL de F06. El proxy solo elimina el prefijo `/rest/v1`;
el servidor procesa los JWT y consultas. Se verifica el ciclo
`off → pilot → off → on → off`, tercero, invitado, sesión incorrecta,
consentimiento y persistencia al pausar. El script deja el entorno cerrado.
No prueba el Auth alojado ni un dispositivo físico.

## Procedimiento para el piloto futuro · requiere aprobación separada

1. **Preflight, de solo lectura.** Confirmar en Dashboard y en la conexión
   administrativa el proyecto autorizado y el mismo endpoint HTTPS. Confirmar
   respaldo/PITR y permisos vigentes. Correr
   `docs/validation/jquote-act-02/00-preflight-solo-lectura.sql`.
   La Data API debe exponer `public`, no `private`.
   Si existen objetos JQuote, comparar firmas, definiciones y ACL con el lote:
   no reinstalar ni aplicar parcialmente si difieren. Usar cuenta operadora
   aprobada y dos cuentas sintéticas distintas; no pegar secretos en el chat.
2. **Instalar sin abrir.** Desde la raíz del SHA aprobado, verificar
   `sha256sum -c docs/validation/jquote-act-02/SHA256-SQL-BASE.txt`.
   Solo con conexión y ejecución expresamente aprobadas, usar una transacción:

   ```bash
   psql -X -v ON_ERROR_STOP=1 --single-transaction \
     -f supabase/security-review/jquote-drafts.sql \
     -f supabase/security-review/jquote-library.sql \
     -f supabase/security-review/jquote-service-cases.sql \
     -f supabase/security-review/jquote-versions.sql \
     -f supabase/security-review/jquote-rpc-candidate.sql \
     -f supabase/security-review/jquote-f06-local-capabilities.sql \
     -f supabase/security-review/jquote-rollout-control.sql
   ```

   Verificar modo `off`, recarga de caché de PostgREST, capacidad `false`
   para dos JWT de prueba y tercero, negación de datos/escrituras y
   acceso a tablas privadas denegado. No modificar esquemas expuestos ni
   ampliar permisos de otros módulos.
3. **Cliente, con aprobación de publicación independiente.** En el entorno web
   de pruebas autorizado y **EAS `preview`** (el workflow aprobado usa
   `eas update --environment preview`), configurar
   `EXPO_PUBLIC_JOBIN_JQUOTE_HOSTED=1`. No tocar producción.
   No incluir ni activar el flag local. Entregar solo el SHA integrado
   autorizado y verificar en web que `off` mantiene vista previa. Antes de
   una OTA, exigir del workflow la comprobación del APK lote B
   `41e50738-6514-4fd5-8b90-2a3a1f744829` y el fingerprint
   `c2369c876ebc3a9a8edf3710fc19615653b3689d`; no ejecutar publicación
   para probar compatibilidad. Validar en APK actual tras aprobación, sin
   reinstalar ni distribuir APK.
4. **Abrir solo el piloto aprobado.** El script reemplaza la lista por esos
   dos UUID y exige modo previamente `off`:

   ```bash
   psql -X -v ON_ERROR_STOP=1 -v cliente_id="$CLIENTE_SINTETICO_UUID" \
     -v proveedor_id="$PROVEEDOR_SINTETICO_UUID" \
     -f docs/validation/jquote-act-02/08-piloto.sql
   ```

   Ambos en lista ven el espacio al reabrir, el tercero sigue en vista
   previa. El profesional activa el consentimiento. Repetir solicitud,
   respuesta/decisión, ocultación por defecto y recuperación confirmada en
   web y Jelly 2. Comparar conteo de peticiones, latencia p95, errores,
   aislamiento y límites documentados en F06. No pasar a `on` sin nueva aprobación.
5. **Pausar:** `psql -X -v ON_ERROR_STOP=1 -f docs/validation/jquote-act-02/09-desactivar.sql`.
   Confirmar `false`, que la app vuelve a vista previa al refocalizar y que
   toda nueva lectura/escritura JQuote queda bloqueada mientras se preservan
   los registros. Una operación ya en curso podría completar; reconciliar su
   resultado antes de repetirla. No requiere publicación, reinstalación ni
   reversión destructiva del esquema. Eliminar el flag en la próxima build
   autorizada es una medida opcional, no necesaria para pausar.

Sin cambios alojados, publicaciones, APK, multivisor, gastos, IA, pagos ni F07.
