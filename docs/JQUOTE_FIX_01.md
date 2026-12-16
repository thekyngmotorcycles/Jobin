# JQUOTE-FIX-01 · Recepción y contexto del cliente

Base #377, piloto alojado autorizado de dos cuentas. Se preserva la lógica y las siete definiciones instaladas; no se reinstala el lote. El guardado de recepción ya funcionó en el servidor, pero ReceivingControl esperaba un toque para leerlo al remontar.

- Lectura automática por entrada/ámbito verificado, estado desconocido separado de desactivado, mutación explícita únicamente, error/reintento de lectura.
- Pastilla real del perfil. Interruptor compartido con Mis JCards sin estilos alternativos. Separación servidor por rol mediante los filtros existentes con prefijos permitidos.
- Centro cliente: contactos profesionales aceptados, búsqueda general existente, resumen completo del actor y cinco expedientes con versión reciente. No cuenta versiones repetidas, no consulta cada expediente ni suma pagos ficticios. El permiso de recepción y las reglas de pares se siguen verificando al enviar.
- Composición horizontal desde 720 dp de ancho útil web; una columna móvil/ventana estrecha.

## Activación alojada separada
Con aprobación del propietario y CI correcto, comprobar el modo pilot y el contrato actual de `private.jobin_service_case_list(text,uuid,integer)`. Aplicar exclusivamente `supabase/security-review/jquote-fix-01.sql` dentro de una transacción con comprobación de ACL, modo y participantes; conserva la firma y concesiones existentes y añade un RPC privado protegido y su wrapper público invoker. Verificar los dos roles, cuenta excluida y off. No cambiar el modo, las cuentas, el consentimiento ni los datos existentes. No publicar un cliente que use el nuevo contrato antes de instalarlo.

## Validación
CI incluye pruebas de contrato, parsing, permisos y roles en el mismo fixture F06/ACT-02. La validación física posterior se limita a recepción al reentrar, separación de bandejas, selección de contacto/búsqueda, envío y resumen reciente en Android y web. No nueva APK, multivisor, cambios de JAdmin ni gastos.
