# QA de la entrega Aurora · 29 diciembre 2026

## Estado de la rama
- Rama: `feature/customer-number-12-digits`.
- PR: `#2`, borrador; no fusionada.
- El workflow de CI aplica las migraciones 001–018 en un PostgreSQL efímero y valida los SQL del expediente de sucursal.
- Producción permanece sin las migraciones 013–017. No se debe usar producción para validar esta entrega.
- La vista previa requiere una base PostgreSQL de pruebas independiente; el entorno Preview no debe recibir el `DATABASE_URL` productivo.

## Cobertura automatizada
- Sintaxis JavaScript y pruebas unitarias.
- Número permanente de 12 dígitos: generación, formato, unicidad e inmutabilidad.
- Migraciones de esquema y existencia de triggers/índices/tablas.
- Rechazo de solicitudes de tarjeta personal para persona moral.
- Reintento de un link Jaguar vencido; un cobro autorizado no se reinicia y un importe distinto no altera la referencia original.
- Parseo de las consultas SQL de historial de sucursal contra PostgreSQL real efímero.
- Pruebas HTTP autenticadas contra el servidor real y PostgreSQL efímero: acceso al perfil y contratos pendientes, firma TOTP de todas las cuentas activas, desbloqueo de operaciones, lectura del expediente completo, ocultamiento del PAN, depósito con cuenta explícita, rechazo de cuenta ajena e idempotencia.
- API de convenio Jaguar: creación de intención, renovación tras expirar, conservación de intención autorizada y rechazo de referencia con importe distinto.
- Crédito: solicitud normal, rechazo de 120 MSI para score bajo, aprobación humana de oferta normal, aprobación VIP a 120 meses con 0% y rechazo de 9.59.
- Política de cierre: saldo, deuda, acuerdos programados.
- Normalización de rutas exentas para que el titular pueda leer y firmar el contrato actualizado.

## Validación manual cuando exista Preview con DB aislada
1. Alta de persona física y persona moral; confirmar número de cliente único de 12 dígitos.
2. Abrir segunda cuenta al mismo titular; confirmar que conserva el número de cliente y genera identificadores nuevos de cuenta.
3. Abrir perfil, cambiar correo con autenticación, consultar score y avisos.
4. Ingresar con contrato pendiente; verificar que la notificación de firma aparece primero, abrir documento, aceptar y confirmar que se desbloquean las operaciones.
5. En sucursal, consultar el expediente por 12 dígitos y por EAN-13; comprobar tarjetas enmascaradas, créditos, estados, reclamos, avisos y bitácora.
6. Escanear EAN-13 en ventanilla; verificar lista de cuentas activas y selección obligatoria de cuenta destino.
7. Intentar cierre con saldo, adeudo de crédito, adeudo de tarjeta y pago programado; todos deben bloquearse. Con saldo cero y sin obligaciones, emitir oficio, firmarlo y verificar la espera de siete días.
8. Crear link Jaguar, pagar con tarjeta Aurora simulada y con cuenta; comprobar idempotencia, referencia, importe y rechazo de datos incorrectos.
9. Repetir pagos y referencias; nunca debe duplicarse un asiento escolar ni reiniciarse un cobro ya autorizado.

## Seguridad
- No introducir PAN/CVV reales. Los datos de tarjeta Aurora son exclusivamente de simulación.
- No copiar claves privadas, códigos TOTP, contraseñas ni CVV en tickets o chats.
- No activar despliegue de producción ni ejecutar migraciones persistentes sin respaldo, base aislada validada y autorización expresa.
