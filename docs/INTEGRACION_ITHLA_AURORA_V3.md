# Banco Aurora V3 — cuentas, tarjetas y cobros ITHLA

## Estado instalado
- **Aurora**: repo `DanieOfff75/banco-aurora`, PostgreSQL propio en Supabase, Vercel independiente.
- **Jaguar**: repo `DanieOfff75/plataforma-jaguar`, base escolar separada.
- Cuenta receptora: convenio virtual `ITHLA`, asociado a la cuenta empresarial registrada por Recursos Monetarios.
- La credencial de convenio solo está almacenada como variable sensible de servidor en Jaguar; Aurora guarda su hash.
- Los SQL ya se aplicaron en las bases correspondientes. **No reinstalarlos**.

## Identificadores
Cada cuenta de Aurora dispone de:
- `account_no`: identificador interno legado, se conserva para compatibilidad.
- `branch_account_no`: 12 dígitos para ventanilla.
- `interbank_demo_id`: 18 dígitos con prefijo reservado para simulación (`999`); no corresponde a una CLABE real.
- `bic_demo`: `AURXMXTSXXX`, identificador internacional del entorno; no es un SWIFT/BIC emitido por una entidad bancaria.
- `receipt_reference`: referencia única `AU-<32 hexadecimal>` al registrar operaciones.

## Tarjetas de débito virtuales
- El operador emite una tarjeta desde Sucursal, verificando el código TOTP.
- El titular visualiza último cuarteto y vencimiento en su banca.
- Para revelar los 16 dígitos y código de seguridad requiere TOTP.
- El número inicia con `9999` y deliberadamente falla Luhn: no es un PAN utilizable en redes de tarjetas reales.
- El código de seguridad se deriva temporalmente con `SIM_CARD_KEY`; nunca se guarda en la base de datos.
- Las tarjetas de crédito y desembolsos **no están habilitados**. Existe una tabla separada para futuras solicitudes, sin implicar una línea aprobada.

## Flujo de cobro escolar
1. Recursos Monetarios entra a Plataforma Jaguar → Recursos Monetarios → **Cobro Aurora**.
2. Selecciona un cargo pendiente/parcial. Jaguar calcula el importe exacto pendiente según los pagos registrados.
3. Jaguar llama a Banco Aurora **de servidor a servidor** usando `AURORA_MERCHANT_KEY`. No envía nombre, matrícula, ni información personal del alumno.
4. Aurora crea una orden de pago única de 30 minutos y responde con un enlace HTTPS de `/checkout/<uuid>`.
5. El titular abre el enlace e inicia sesión en Aurora. Selecciona su tarjeta virtual y autoriza con número, vencimiento, código virtual y TOTP.
6. Si hay saldo, Aurora realiza el movimiento contable atómico entre ambas cuentas, con una referencia `AU-...`. Si no, responde saldo insuficiente y no crea el movimiento.
7. Recursos Monetarios pulsa **Verificar pago**. Jaguar consulta al banco el importe, referencia, identificador y estado; registra la confirmación en `recursos_aurora_verificaciones`, idempotente.
8. **No se modifica automáticamente `recursos_pagos` ni el estado del cargo.** Falta probar y aprobar la segunda fase de conciliación oficial con las reglas de Finanzas.

## Seguridad y limitaciones
- Las APIs privadas no exponen la clave de convenio al navegador.
- Los importes se calculan en Jaguar desde el cargo y se validan de nuevo al verificar la confirmación.
- Aurora calcula saldos por partidas contables; el checkout se resuelve bajo bloqueo y transacción.
- La pasarela virtual no transmite ni acepta tarjetas de bancos reales, SPEI o dinero real.
- La pantalla de checkout no registra el código de seguridad virtual ni lo comparte con Jaguar.
- Falta prueba integral real de login, tarjeta, saldo insuficiente, cobro válido, doble envío y conciliación.
- La **segunda fase** deberá agregar procesamiento automático de pago verificado en `recursos_pagos`, con enlace explícito a `recursos_cuentas`, autorización por rol, conciliación de duplicados y tratamiento de reembolsos.
- Futuro: ciclo de vida de crédito (solicitud, autorización, línea, intereses, vencimientos, estados de cuenta y abonos) completamente separado del saldo de débito.

## Archivos
- Aurora `sql/003_aurora_identificadores_tarjetas_convenios.sql`, `lib/virtual-banking.js`, `public/app.js`, `public/style.css`.
- Jaguar `sql/ITHLA_AURORA_CONCILIACION_V1.sql`, `routes/aurora-banking.js`, `assets/aurora-payments.js`, `api/router.js` y `vercel.json`.
