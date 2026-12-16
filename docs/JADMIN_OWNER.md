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

## JADMIN-ACT-02 · verificación administrativa por TOTP

Candidato pendiente de autorización independiente. Se reutilizan Supabase Auth, la sesión de Jobin y la aplicación de autenticación del titular. El acceso personal, Google Login y las funciones comerciales mantienen sus requisitos actuales. No hay claves de servicio en el teléfono.

### Preparación del entorno por el operador

1. Comprobar en Supabase Auth que están habilitados el alta y la verificación TOTP. No activar una política global de MFA. Conservar los proveedores actuales. Preparar el registro privado de la intervención y el procedimiento de recuperación del titular antes del alta.
2. Contrastar únicamente los contratos usados por [jadmin-mfa.sql](../supabase/security-review/jadmin-mfa.sql) con el entorno autorizado. Se requieren las columnas de sesión `id, user_id, aal, factor_id, not_after`, el estado y tipo del factor en Auth, el perfil activo y los campos `deleted_at, banned_until` de Auth. El JWT verificado por PostgREST debe incluir `sub`, `session_id`, `exp`, `aal` y `amr` con método `totp` y hora Unix en segundos. Verificar que las dos funciones privadas de membresía siguen los contratos de las migraciones de acreditaciones y moderación. Si incorporan otras condiciones, preservarlas al añadir el control de tiempo.
3. Conservar las definiciones y concesiones anteriores para reversión. Confirmar que las tres RPC de identidad, sus firmas y retornos coinciden con el contrato de ACT-01 y que el esquema privado no se expone por la API. La prueba local usa sustitutos sintéticos para esas RPC alojadas. El archivo depende de los contratos reales y no instala sustitutos.
4. Solo en una intervención autorizada, ejecutar el archivo **una vez dentro de una transacción privada**, fuera de las migraciones automáticas. Añade `private.jadmin_seconds()` y `public.jobin_jadmin_access()`, conserva las membresías de acreditaciones y moderación y exige verificación reciente al usarlas. Traslada las tres operaciones de identidad al esquema privado, revoca la ejecución directa y protege sus firmas públicas y las lecturas de solicitudes y documentos ajenos. No cambia `is_identity_reviewer()`, las membresías ni la función temporal de Owner.
5. Verificar las concesiones y las denegaciones de la matriz inferior antes de confirmar. Si hay diferencias, revertir la transacción. Tras confirmar, actualizar la caché de esquema de PostgREST si procede. Coordinar la disponibilidad del servidor antes de habilitar el cliente. Sin la nueva RPC, el cliente no muestra la entrada ni carga datos administrativos. El servidor protegido también deniega llamadas administrativas sin MFA de clientes anteriores.
6. Comprobar con una cuenta de prueba autorizada que la integración real de Auth conserva la marca temporal TOTP al renovar el token y entrega una sesión vinculada al factor. Registrar el resultado sin incluir claves, JWT, códigos, enlaces privados ni datos de expedientes.

### Configuración desde el teléfono

1. Iniciar sesión normalmente y abrir **Perfil → Opciones → Administración de Jobin** desde la cuenta propia. El permiso de identidad existente basta para iniciar este proceso. No hace falta conceder Owner, acreditaciones ni moderación.
2. Pulsar **Configurar autenticador**. En el autenticador del mismo teléfono, añadir una cuenta mediante clave manual basada en tiempo. Si Jobin está abierto en otra pantalla, se puede escanear el QR. No enviar ni fotografiar la clave. Supabase puede cerrar las otras sesiones al verificar un factor nuevo.
3. Regresar a Jobin, introducir el código de seis dígitos y pulsar **Verificar y continuar**. Si ya existe un TOTP verificado, elegirlo y usar su código. No duplicar el alta. Si se interrumpe el alta antes de verificar, descartar la entrada incompleta y volver a configurar desde la sesión correcta.
4. Verificar el acceso de identidad antes de solicitar nuevos permisos. La autorización administrativa dura como máximo **30 minutos desde el último TOTP**, limitada además por la vigencia del JWT y de la sesión. Renovar el token no amplía esos 30 minutos. El cliente consulta el tiempo restante al abrir o recuperar una revisión. El servidor exige el nivel AAL2, un factor TOTP verificado de la misma cuenta y una sesión activa en cada operación protegida.
5. Para activar Owner en una intervención posterior, seguir la asignación anterior con el UUID de Auth verificado y los dos permisos aprobados por separado. Renovar la sesión y comprobar las herramientas autorizadas. No usar el nombre de usuario como identificador de asignación.

### Recuperación y revocación

- **Pérdida del teléfono.** Suspender los permisos administrativos afectados y registrar su estado anterior. Revocar sesiones mediante los controles existentes de Auth. Tras verificar al titular por el canal privado, el operador autorizado elimina el factor perdido con la administración de factores de Supabase Auth. No solicitar códigos ni aceptar el cambio de contraseña como sustituto de AAL2.
- **Nueva configuración.** Con la cuenta recuperada y las sesiones anteriores revocadas, restaurar bajo supervisión solo la membresía previamente aprobada necesaria para entrar. Verificar el nuevo autenticador y restablecer los demás permisos autorizados. No existe acceso de emergencia desde el cliente.
- **Retirada de Owner.** Usar la referencia y los tres booleanos falsos descritos arriba. La membresía de identidad es independiente. Para retirar todo acceso, reconciliar también identidad y las membresías previas que no pertenecían al alta. Invalidar las sesiones y comprobar la denegación. Los enlaces temporales ya emitidos pueden seguir vigentes hasta su vencimiento de 60 o 120 segundos.
- **Reversión técnica.** Si la transacción sigue abierta, hacer rollback. Tras una instalación confirmada, suspender primero el acceso administrativo, restaurar las definiciones y concesiones respaldadas en una transacción controlada y verificar el cierre de las rutas sensibles antes de reabrir. No retirar el control MFA con permisos activos para recuperar una cuenta.

### Comprobaciones concretas tras la activación autorizada

| Caso sintético | Resultado esperado |
| --- | --- |
| Cuenta sin permiso, con acceso ordinario o Google | Puede usar su perfil y documentos propios. No se ofrece alta de JAdmin ni acceso por ruta directa. |
| Revisor con AAL1 o código inválido | Sin indicadores, colas, documentos ajenos ni decisiones, incluso por API directa. |
| TOTP correcto y permiso de identidad | Puede leer la cola y pasar al historial sin otro código. Los módulos ajenos siguen denegados. |
| Acreditaciones o moderación concedidas por separado | Solo se habilita el ámbito concedido. Se mantienen los controles del expediente y los registros de decisión. |
| TOTP vencido, sesión distinta, revocada o factor retirado | La siguiente operación queda denegada. Se vuelve a comprobar al entrar o regresar. |
| Retirada de una membresía | El servidor deniega ese ámbito aun con AAL2 válido y conserva los permisos independientes. |

La organización visual vigente se documenta en [JADMIN-UI-01](JADMIN_UI_01.md).
