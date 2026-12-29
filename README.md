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
- Historial de movimientos, control de sesiones, bloqueo tras intentos fallidos e identificadores de idempotencia.

## Arranque local
1. Crear una **nueva base de datos PostgreSQL**, separada de Jaguar, con TLS para producción.
2. Ejecutar `sql/001_initial.sql` en la nueva base.
3. `npm install`
4. Configurar variables de `.env.example` en el entorno; no subir claves a Git.
5. Crear primer operador: `STAFF_EMAIL=operador@ejemplo.test STAFF_PASSWORD='una-contraseña-larga' npm run bootstrap`
6. `npm start`, abrir `http://localhost:3000`.

Si se crea el operador con `bootstrap`, debe configurarse su TOTP antes de operación pública; el script sólo sirve para el arranque inicial. El correo y contraseña de la sucursal nunca se entregan a clientes.

## Seguridad y límites para producción
Esta entrega es un **MVP de código y pruebas unitarias**, no una implementación financiera certificada. Antes de abrirlo a usuarios externos hacen falta: endurecer bootstrap/alta y permisos de personal, TOTP obligatorio para staff, flujo de recuperación, protección CSRF reforzada y límites de API persistentes, cifrado/gestión segura de secretos TOTP, auditoría externa, observabilidad, backups, recuperación ante fallos, pruebas e2e de concurrencia, cumplimiento de privacidad y pruebas de transacciones contra una base real. Debe evitarse toda confusión con entidades financieras reguladas.

Los destinos externos son sólo **asientos de contrapartida** (`external_sim`): nunca se realiza un pago externo. El sistema no emite CLABE válida ni acepta fondos reales.

## Integración futura con Jaguar
Crear una API de conciliación firmada entre dos sistemas, con autorización específica, límites e idempotencia; no compartir la base de datos escolar ni otorgar acceso directo a las tablas de cuentas.
