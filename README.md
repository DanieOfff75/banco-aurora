# Banco Aurora — base funcional de banca de simulación

Proyecto **totalmente independiente** de Plataforma Jaguar y Portal SETECFI. La denominación Banco Aurora es provisional y no corresponde a una institución financiera real. No utiliza dinero real, SPEI, tarjetas, ni conexiones con otros bancos.

## Incluye
- Portal público `/` con diseño responsive.
- Inicio de sesión de clientes `/login` y portal de cuentas `/app`.
- Acceso interno de sucursal `/access/admin` con usuarios de rol `staff`.
- Alta de persona física o moral, con número de cliente permanente de 12 dígitos; apertura de cuenta y entrega única de credenciales temporales.
- Identificadores de cliente separados de los números de cuenta, interbancario y ventanilla; al contratar otra cuenta se reutiliza el expediente y el número de cliente.
- Score interno de 0.00 a 10.00, con inicio en 5.00 y evaluación orientativa de productos según antigüedad, actividad, pagos y atrasos.
- Restricción de tarjetas personales de débito y crédito para personas morales; el financiamiento empresarial sigue su evaluación separada.
- TOTP en el acceso del cliente y al transferir; contraseña temporal con cambio forzoso.
- Depósitos de sucursal, transferencias entre usuarios y destinos externos simulados.
- Libro mayor de doble partida en PostgreSQL, con operaciones atómicas y saldos calculados a partir de asientos contables.
- Portal del cliente con perfil, número permanente, score visual, cambio de correo con TOTP, cambio de contraseña, acceso a Clave Polar y centro de notificaciones.
- Crédito personal y empresarial con evaluación de capacidad; el límite empresarial preliminar escala con hasta 24 meses de flujo libre del negocio. Los 120 MSI sin intereses se reservan a personas físicas VIP Aurora con score >= 9.60 y aprobación humana.
- Avisos flotantes prioritarios para firma de contrato, mantenimiento, seguridad y ofertas simuladas; publicación por sucursal con TOTP.
- Contrato Aurora versión 2026.3 con 36 cláusulas y aceptación obligatoria por cada cuenta activa antes de operaciones protegidas.
- Expediente integral de sucursal: cuentas, saldos, movimientos, tarjetas enmascaradas, contratos, créditos, mensualidades, estados de tarjeta, disputas, acuerdos de pago, avisos, cierres y bitácora.
- Tarjetón del cliente con código de barras EAN-13 derivado del número permanente de 12 dígitos; el escaneo consulta el expediente, nunca autoriza por sí solo.
- Depósitos de ventanilla por número de cliente: lista las cuentas activas y obliga al operador a seleccionar explícitamente la cuenta destino; el servidor valida que pertenezca al cliente.
- Cierre diferido de cuenta: verificación de saldo y adeudos, oficio con huella, firma del titular, plazo de aviso de siete días y cierre automático; el historial y el número de cliente se conservan.
- Integración Jaguar simulada para links de pago con tarjeta Aurora o cuenta; autorización/idempotencia en Aurora y sin almacenar CVV.
- Historial de movimientos, control de sesiones, bloqueo tras intentos fallidos e identificadores de idempotencia.

## Arranque local
1. Crear una **nueva base de datos PostgreSQL**, separada de Jaguar, con TLS para producción.
2. Ejecutar `sql/001_initial.sql` en la nueva base.
3. `npm install`
4. Configurar variables de `.env.example` en el entorno; no subir claves a Git.
5. Crear primer operador: `STAFF_EMAIL=operador@ejemplo.test STAFF_PASSWORD='una-contraseña-larga' npm run bootstrap`
6. `npm start`, abrir `http://localhost:3000`.

Si se crea el operador con `bootstrap`, debe configurarse su TOTP antes de operación pública; el script sólo sirve para el arranque inicial. El correo y contraseña de la sucursal nunca se entregan a clientes.

## Migraciones de esta entrega
Aplicar en orden sobre una base de pruebas aislada y después de respaldo: `013_customer_number_permanent.sql`, `014_business_credit_card_guard.sql`, `015_score_scale_0_10.sql`, `016_customer_portal_notifications_terms.sql`, `017_account_closure_workflow.sql` y `018_vip_120_msi.sql`. La migración 016 permite conservar varias versiones de contrato por cuenta y crea el buzón de notificaciones. La 017 agrega los oficios de cierre diferido. No aplicar directamente en producción sin validar el respaldo, el esquema y los recorridos de punta a punta.

## Seguridad y límites para producción
Esta entrega sigue siendo un **simulador**, no un banco ni una implementación financiera certificada. La CI valida sintaxis, pruebas unitarias y aplica todas las migraciones 001–018 en un PostgreSQL efímero. También ejecuta pruebas HTTP autenticadas contra esa base aislada: firma de contratos por TOTP, desbloqueo de operaciones, perfil, avisos, expediente de sucursal, tarjetas enmascaradas, depósitos con selección explícita/idempotencia y API de links Jaguar (creación, renovación tras expiración, rechazo de importes distintos y preservación de cobros autorizados), cierres firmados con cancelación de links pendientes, crédito empresarial según flujo libre y ofertas VIP de 120 MSI con tasa 0% solo a score >= 9.60. Se comprueban además la generación/inmutabilidad del número de cliente, bloqueo de tarjetas empresariales y todas las consultas SQL del expediente. Esto no sustituye la validación visual manual desde navegador móvil y escritorio. Aún falta revisar permisos granulares por puesto, protección CSRF reforzada, límites persistentes de API, gestión de secretos, auditoría externa, observabilidad, backups y recuperación ante fallos. El preview de Vercel no debe conectarse a la base de producción.

Los destinos externos son sólo **asientos de contrapartida** (`external_sim`): nunca se realiza un pago externo. Los enlaces Jaguar y las tarjetas son de demostración; no aceptan fondos reales, no producen cargos bancarios reales y no deben presentarse como instrumentos financieros auténticos.
