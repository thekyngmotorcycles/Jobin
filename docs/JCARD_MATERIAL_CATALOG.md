# Renovación de fondos JCard — 2026-12-01

Este registro describe el PR #214. El catálogo vigente y el CHECK v4 están en el [registro central de desarrollo](DEVELOPMENT_STATUS.md).

Trabajo aislado de P4.2 (Codex). Propietario confirma los doce fondos de la propuesta además de Royal Hive, Paper Light y Paper Dark. Catálogo seleccionable: 15 (5 por grupo). Los 28 antiguos se retiran de la selección, conservando sus IDs, recursos, lectura y render para JCards ya guardadas. No se migran preferencias automáticamente.

- Papel, gratis: Royal Hive, Paper Light, Paper Dark, Paper Sand, Paper Slate.
- Plástico duro, plan intermedio: Frost Clear, Gloss White, Smoke Black, Satin Blue, Brushed Polymer.
- Metal, plan superior: Brushed Silver, Graphite Metal, Titanium Gold, Black Metal Satin, Gunmetal Edge.

Royal Hive y los dos papeles existentes conservan exactamente el arte y los parámetros aprobados. Sand y Slate reutilizan el grano local con opacidad 13% sobre el pigmento aprobado y canto mate 2.5 dp. Plástico y metal: acabados estáticos con gradientes alfa, borde sutil y grano direccional limitado según material; sin sensores, texturas descargadas, nuevos assets ni reflejos móviles. Frost Clear simula plástico esmerilado opaco, sin transparencia de datos. Los acabados son primeras versiones para revisión visual; no representan un material físico real. Misma textura en miniatura, perfil propio/visitante y Wallet; candados de pago solo demostrativos.

SQL candidato aditivo: supabase/security-review/jcard-material-backgrounds.sql, reemplaza el CHECK v2 por v3 incluyendo los 31 IDs existentes y los 12 nuevos (43 válidos, 15 seleccionables). No modifica RLS, RPC, filas ni permisos; requiere verificar estado alojado y aprobación específica antes de ejecutarlo. CI 46690561013: database anterior aprobado, gate de evidencia exige prueba SQL del área. Se integra el SQL candidato dentro de la transacción desechable de security-integration.test.sql, después de guardar fondos antiguos, con prueba de los 12 nuevos IDs, rechazo de ID desconocido, preservación de cara y selección previa, lectura autorizada y denegación de escritura ajena. Ejecutar hosted solamente en una transacción independiente con autorización; CI nuevo pendiente. No publicar la galería hasta que el backend acepte los nuevos IDs. Sin dependencias, APK o costes adicionales. CI, revisión visual y merge pendientes.

CI 46691071141: database, lint y TypeScript aprobados; una regresión de tema por dos colores literales en JCardMaterialSurface. Se centralizan ambos valores sin modificar el aspecto. Se sincroniza exclusivamente la rama de fondos con development e1a85953 (P4.3), sin archivos coincidentes ni alteraciones al trabajo de Codex. CI del candidato combinado pendiente.
