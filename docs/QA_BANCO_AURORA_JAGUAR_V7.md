# Banco Aurora V7 + Plataforma Jaguar — matriz de pruebas

**Estado del código:** cambios guardados en GitHub y migraciones de Supabase instaladas. **La versión final aún no está en producción** si Vercel sigue mostrando `402 api-deployments-free-per-day`; validar primero el SHA del último despliegue en Vercel.

## 0. Seguridad y conservación
- Nunca borrar alumnos, matrículas, calificaciones, pagos ni registros de Jaguar.
- No reinstalar migraciones en las bases ya actualizadas.
- Aurora es virtual: ninguna tarjeta es válida en redes reales, ningún depósito mueve efectivo real.
- Los dos proyectos utilizan bases distintas; Jaguar no almacena datos de las tarjetas de Aurora.
- Nunca copiar en chats las contraseñas, claves de convenio, CVV ni las semillas TOTP.

## 1. Apariencia y navegación (móvil + computadora)
- Home, login, cliente, sucursal y checkout: fondo nocturno por defecto, luces aurorales en movimiento.
- Cambiar a modo claro, navegar y recargar: preferencia conservada; regresar a oscuro.
- Activar reducción de movimiento desde el dispositivo: animaciones deshabilitadas.
- Sucursal: cambiar Registro / Depósitos / Cuentas / Tarjetas / Créditos / Convenios; solo muestra la sección seleccionada.
- En la portada pública no aparece el enlace de sucursal, pero /access/admin sigue protegido por contraseña y TOTP.

## 2. Cuentas y tarjetas
- Registrar persona física SIN tarjeta: se crea cliente y cuenta; no tarjeta.
- Registrar persona física CON Aurora Esencial: se crea tarjeta virtual durante el alta.
- Ver catálogo Esencial, Brillo, Horizonte y Boreal y sus requisitos; una cuenta recién creada no califica automáticamente para tarjetas superiores.
- Registrar persona moral: por defecto sin tarjeta; intento de forzar tarjeta debe rechazarse.
- En Tarjetas, escribir número de cuenta: se muestran score de simulación, niveles elegibles y criterios para desbloquear otros.
- Una cuenta con tarjeta activa no puede recibir otra activa duplicada.

## 3. Operaciones y seguridad
- Cambiar contraseña temporal al primer acceso y activar Clave Polar con TOTP.
- Cinco Claves Polar incorrectas: bloqueo temporal; reinicio mediante TOTP.
- Transferencia entre cuentas: saldo suficiente y faltante; referencia y comprobante digital premium PDF/JPG.
- Depósito normal: comprobante térmico de 80 mm, PDF/JPG y reimpresión por referencia.
- Una transferencia o depósito repetido con la misma idempotency key no genera segundo asiento.
- Tarjeta de un tercero o vencida: operación rechazada.
- Consulta de recibo de un tercero desde cuenta no autorizada: acceso denegado.

## 4. Productos bancarios
- Aurora Esencial: no genera cashback ni rendimientos.
- Brillo/Boreal elegibles: al pagar en checkout Aurora, cashback virtual registrado como movimiento independiente y sin segundo beneficio por retry.
- Horizonte/Boreal: reclamar rendimiento diario; segundo intento el mismo día no vuelve a acreditar.
- Crédito personal / empresarial: solicitud, revisión y decisión del operador bajo TOTP; **NO hay desembolso ni plan de amortización todavía**.

## 5. Recursos Monetarios ITHLA
- Verificar saldo de caja separado de la cuenta bancaria.
- Cuenta bancaria unificada id 2, cuenta histórica de transferencias id 3 desactivada con saldo cero.
- Antes de mover dinero verificar que saldos Aurora e ITHLA coincidan.
- Cobro con tarjeta: cargo escolar → solicitud Aurora → pago → verificar; cargo acreditado una sola vez.
- Transferencia de alumno a empresa ITHLA: verificar AU-..., monto y cuenta destino; impedir reutilización.
- Depósito ordinario de otra persona no puede utilizarse para descontar caja.
- Caja→Banco: elegir **Depósito institucional ITHLA** en sucursal, exigir TOTP del operador, depositar en cuenta ITHLA, copiar el ticket; en Jaguar usar **Depositar caja en Aurora**.
- El movimiento de caja debe bajar exactamente la cantidad que sube la cuenta bancaria, y el saldo de Aurora no cambia al hacer solo la conciliación en Jaguar.
- Intentar usar el mismo ticket otra vez: debe responder «ya conciliado», sin duplicar movimiento.
- Intentar depositar más de lo que existe en caja: Jaguar debe rechazar la conciliación y señalar diferencia pendiente para revisión.
- Comprobar nuevo corte de caja e historial sin alterar comprobantes antiguos.

## 6. Criterio para declarar la versión estable
- Implementaciones + despliegues con código actual en `READY`.
- Recorridos reales probados desde navegador móvil y escritorio.
- Saldos y conteo de partidas contables verificados antes y después.
- Pruebas negativas, duplicados y permisos satisfactorias.
- Sin errores críticos de JavaScript o Vercel Runtime en los endpoints.

**Pendientes funcionales deliberados:** crédito desembolsado/amortización, automatización sin acción de verificación de pagos escolares y pruebas end-to-end autenticadas. No afirmar producción plena hasta completarlos.
