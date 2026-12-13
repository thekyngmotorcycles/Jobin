# JQ-F01 — contrato de borradores privados (candidato)

Base: `9dcaca1f0d057bda2e72601215b3610294e0b1d6`. Alcance independiente de Dot (PERF-CASA #331 y su multivisor #332). No se modifica Home, JShop, rutas, interfaz, navegación, reglas de seguridad existentes ni registro central que Dot pueda estar actualizando.

## Entrega de este candidato

- `quote-draft.ts`: modelo compartido de borrador, decodificación de datos no confiables por lista permitida, datos pendientes explícitos, revisión con el motor existente `manual-quote.ts`, contrato de escritura con identificador de operación y revisión esperada.
- `quote-draft.test.ts`: pruebas de regresión centradas en borradores incompletos, aritmética existente, exposición de precios, límites, validación y escritura.
- No hay adaptador conectado ni persistencia real todavía. No se declara funcionalidad operativa. No se habilitan botones, IA, envío ni aceptación.

## Contrato futuro de almacenamiento (propuesta, no SQL ejecutado)

Un borrador pertenece a un ámbito privado verificado por el servidor: cuenta personal o empresa autorizada. El actor y el ámbito se derivan de la sesión y de los vínculos vigentes, nunca de una cara JCard ni de un owner enviado por el cliente. Identidad del documento UUID, revisión monotónica y timestamps de servidor. Destinatario y expediente opcionales en borrador; identificadores no prueban elegibilidad. El servidor comprueba el acceso y relaciones antes de leer o escribir, rechaza sesiones obsoletas, actor revocado, destinatarios no elegibles y expedientes ajenos. No reutilizar credenciales de mensajes como prueba de permisos de presupuestos.

Guardar y actualizar mediante operación atómica; comparar revisión esperada, impedir pérdida de cambios concurrentes y deduplicar operación por actor/ámbito/identificador, rechazando reutilización con otro contenido. No almacenar datos de sesión en las filas ni permitir que el cliente elija propietario, total definitivo, estado de envío o historial. Listados paginados con metadatos mínimos, detalle bajo demanda. Aplicar política de acceso real con pruebas negativas entre cuentas, empresas y roles. Revisar esquema existente antes de diseñar migración local; aplicar a hosted solo tras autorización separada.

El borrador admite partidas aún sin cantidades o precios; no se convierten a cero. El motor existente trabaja en centavos, redondea de forma determinista y conserva límites de 50 partidas. El servidor recalculará resultados antes de publicar y comprobará las condiciones obligatorias; ni los importes calculados ni el contrato del cliente son autoridad fiscal o de autorización. Las modalidades de comisión y otras reglas reguladas quedan fuera. La vista cliente solo obtiene proyección autorizada; el ojo no equivale a control de acceso a una fila. Una futura versión enviada será inmutable; cualquier modificación requerirá revisión y aceptación nueva.

Siguiente subpaso: revisar el esquema de cuentas y organizaciones, preparar adaptador y migración local de borradores con pruebas de aislamiento e idempotencia. No conectar la interfaz hasta contar con acceso real verificado y autorización correspondiente. No APK ni gasto adicional.

## Prototipo de almacenamiento en CI (2026-12-13)
Base actualizada a `b2f9c1a14bfeb0d45580027790baf29d26d0192e` (incluye PERF-CASA de Dot). `docs/validation/jquote-f01/draft-storage.prototype.sql` crea tablas y funciones exclusivamente dentro de una transacción descartable de `tests/jquote-draft-storage.test.sql`, incluida desde la suite SQL existente. No se instala como migración ni se conecta a la aplicación. Prueba lectura privada, creación, reintento idempotente, conflicto de revisión, rechazo de payload ajeno y aislamiento entre cuentas. La cuenta/empresa propietaria se deriva de auth.uid(); las referencias de destinatario y expediente siguen siendo no verificadas y no se pueden enviar. No hay delegación de trabajadores. Antes de crear una migración real: comprobar identidad y sesión revocada con el esquema de auth real (el fixture CI solo simula auth.uid), contratos alojados de organización, límites/retención del registro idempotente, borrado de cuenta, y adaptar autorización y API pública según el alcance aprobado. Validar con CLI local, no aplicar SQL alojado. El servidor no ha sido modificado.
