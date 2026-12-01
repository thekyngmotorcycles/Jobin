# Renovación de fondos JCard — 2026-12-01

Trabajo aislado de P4.2 (Codex). El propietario autoriza retirar fondos antiguos e iniciar los nuevos. Catálogo anterior: 31. Objetivo: máximo 15, cinco por material (Papel gratis, Plástico duro y Metal de pago).

## Primera etapa: catálogo seleccionable

Se ofrecen únicamente Royal Hive, Paper Light y Paper Dark, con IDs y recursos existentes, sin modificar color, textura, grosor aprobado, datos ni diseño de la tarjeta. Se ocultan de la galería los restantes fondos antiguos, pero no se borran identificadores ni renderizadores: las JCards guardadas en perfiles, otras cuentas y Wallet continúan resolviendo sus fondos. No se migran preferencias, ni se modifican SQL alojado, permisos, cobros, dependencias o APK. La pantalla de negocio reutiliza la misma galería.

## Propuesta recuperada — pendiente de confirmar acabados individuales

- Papel: Royal Hive, Paper Light, Paper Dark, Paper Sand, Paper Slate.
- Plástico duro: Frost Clear, Gloss White, Smoke Black, Satin Blue, Brushed Polymer.
- Metal: Brushed Silver, Graphite Metal, Titanium Gold, Black Metal Satin, Gunmetal Edge.

No crear recursos visuales ni aplicar diseños pendientes sin autorización. Los tres primeros están aprobados en DESIGN_RULES.md G1.1–G1.3. Confirmar el catálogo restante y la política de migración antes de retirar definitivamente IDs antiguos o modificar restricciones del servidor. Los candados seguirán siendo demostrativos durante desarrollo. Validar ambas caras, temas y compatibilidad con selecciones antiguas; CI y autorización de merge pendientes. 
