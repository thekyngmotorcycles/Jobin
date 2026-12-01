# Renovación de fondos JCard — 2026-12-01

Trabajo aislado de P4.2 (Codex). Propietario confirma los doce fondos de la propuesta además de Royal Hive, Paper Light y Paper Dark. Catálogo seleccionable: 15 (5 por grupo). Los 28 antiguos se retiran de la selección, conservando sus IDs, recursos, lectura y render para JCards ya guardadas. No se migran preferencias automáticamente.

- Papel, gratis: Royal Hive, Paper Light, Paper Dark, Paper Sand, Paper Slate.
- Plástico duro, plan intermedio: Frost Clear, Gloss White, Smoke Black, Satin Blue, Brushed Polymer.
- Metal, plan superior: Brushed Silver, Graphite Metal, Titanium Gold, Black Metal Satin, Gunmetal Edge.

Royal Hive y los dos papeles existentes conservan exactamente el arte y los parámetros aprobados. Sand y Slate reutilizan el grano local con opacidad 13% sobre el pigmento aprobado y canto mate 2.5 dp. Plástico y metal: acabados estáticos con gradientes alfa, borde sutil y grano direccional limitado según material; sin sensores, texturas descargadas, nuevos assets ni reflejos móviles. Frost Clear simula plástico esmerilado opaco, sin transparencia de datos. Los acabados son primeras versiones para revisión visual; no representan un material físico real. Misma textura en miniatura, perfil propio/visitante y Wallet; candados de pago solo demostrativos.

SQL candidato aditivo: supabase/security-review/jcard-material-backgrounds.sql, reemplaza el CHECK v2 por v3 incluyendo los 31 IDs existentes y los 12 nuevos (43 válidos, 15 seleccionables). No modifica RLS, RPC, filas ni permisos; requiere verificar estado alojado y aprobación específica antes de ejecutarlo. El CI normal no aplica SQL de security-review; se añade comprobación de catálogo/allowlist y se requiere validación SQL aislada antes de hosted. No publicar la galería hasta que el backend acepte los nuevos IDs. Sin dependencias, APK o costes adicionales. CI, revisión visual y merge pendientes.
