# JAdmin · acceso del propietario desde el teléfono

Procedimiento candidato para una autorización posterior. La entrega no asigna cuentas ni instala funciones en Supabase. La entrada sigue siendo Perfil → Opciones → Administración de Jobin. No hay una contraseña nueva ni un mecanismo de autoasignación.

## Autoridad y alcance

El operador registra la designación en `auth.users.raw_app_meta_data.jobin_owner`, gestionado por el servidor. El perfil, los datos editables del usuario, un JWT antiguo y la designación por sí sola no habilitan operaciones. El cliente mantiene pendiente la administración de roles. La autoridad para trabajar sigue en los permisos independientes que comprueba el servidor.

| Permiso solicitado | Fuente y efecto |
| --- | --- |
| Acreditaciones | `private.credential_reviewers` y `jobin_professional_workspace.reviewer`. Permite consultar expedientes y decidir solicitudes ajenas. |
| Moderación | `private.moderators` y `private.active_safety_moderator()`. Requiere que la cuenta no esté bloqueada. Permite la revisión de seguridad y la consulta de denuncias. |
| Identidad | Solo `is_identity_reviewer`. No hay un contrato versionado para otorgarlo. Se conserva cualquier autorización previa. |

Antes de aprobar, considerar **todo** el alcance de cada grupo existente, incluso fuera de JAdmin. Por ejemplo, el permiso de acreditaciones también interviene en la gestión de alcances profesionales. No conceder un grupo si ese alcance excede la autorización.

## Asignación futura

1. Obtener una aprobación expresa que identifique el entorno, el UUID de Auth verificado del titular y los dos permisos solicitados por separado. Verificar la titularidad por el canal privado acordado y registrar al operador, fecha, motivo y estado previo de las dos membresías. Usar un UUID opaco nuevo para la autorización. Nunca guardar secretos ni datos del expediente en la referencia, que puede aparecer en los metadatos del token.
2. Confirmar con el responsable del servicio que están habilitados los controles previstos de reautenticación o MFA, registro y revocación. Comprobar la compatibilidad del campo de Auth y de las dos tablas privadas con el entorno elegido. Ensayar primero en una base aislada. La prueba `tests/jadmin-owner.test.sql` usa cuentas sintéticas y termina con rollback.
3. Solo con autorización de ejecución para ese entorno, un operador de base de datos abre una transacción privada en una conexión dedicada e incluye `supabase/security-review/jadmin-owner.sql`. El archivo crea una función temporal con los privilegios del operador, sin llamadas ni publicación por PostgREST. No instalarla como migración. Usar parámetros enlazados para `pg_temp.jadmin_owner(target, approval, assign, credentials, moderation)`. Los dos primeros son los UUID verificados. Para asignar, `assign` es verdadero y cada permiso toma el valor aprobado. La función exige al menos uno, impide una segunda designación y conserva permisos preexistentes.
4. Validar en la misma transacción el UUID, las membresías efectivas y la referencia guardada. Si hay diferencias, revertir. Confirmar únicamente el cambio aprobado y cerrar la conexión. Conservar el resultado de la transacción en el registro privado de la autorización. El evento SQL registra el intento y su referencia, incluso si se revierte.
5. Con sesión renovada en el teléfono, comprobar la entrada desde el perfil propio, las secciones permitidas y una lectura autorizada. No decidir expedientes reales como prueba. Una cuenta ajena sin permisos debe seguir sin entrada y sin acceso directo.

## Revocación o sustitución

Comprobar si hubo cambios independientes en las membresías desde la asignación. Si los hubo, reconciliarlos antes de retirar permisos. El marcador conserva qué membresías se añadieron en el alta. En una nueva transacción aprobada, usar el mismo procedimiento con el UUID del titular, la referencia original y los tres booleanos en falso. Se retiran únicamente las membresías añadidas y el marcador. Confirmar el resultado, cerrar la conexión, renovar o revocar la sesión mediante Auth y volver a comprobar el acceso. Las autorizaciones previas independientes pueden mantener accesibles sus módulos. Para una sustitución, completar la revocación antes de otra designación.
