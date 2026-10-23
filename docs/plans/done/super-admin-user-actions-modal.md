# Super admin: lista simple de usuarios y modal de acciones

> **Estado:** Implementado — commit `e47c560`

## Contexto

La tab `/super/usuarios` mostraba cada usuario con todas las acciones inline
(asignar negocio, hacer repartidor, nivel, eliminar). En móvil la card se
saturaba y no era evidente dónde tocar.

Se requiere una lista simple con nombre, teléfono, correo y chips de rol. Al
tocar la card se abre un modal con todas las acciones administrativas.

## Decisiones

- La card completa es un botón; abre `UserActionsModal`.
- La lista conserva el buscador y las tabs `Todos` / `Solicitudes`.
- Chips de rol: Super admin, Admin de {negocio}, Repartidor activo/inactivo,
  Solicitante y Suspendido. Un usuario sin roles administrativos se muestra
  como Cliente.
- "Bloquear usuario" reutiliza el sistema de suspensión existente
  (`suspended`, `suspension_reason`, `suspended_until`,
  `suspended_permanent`). Permite iniciar sesión y ver la cuenta, pero bloquea
  cotizar/crear/modificar pedidos. No altera `reputation_negative_points`.
- Toda acción privilegiada exige TOTP, incluida la suspensión manual.
- No se puede suspender a sí mismo ni a otro super admin.
- La suspensión manual no envía correo automático.
- Al suspender se exige motivo y duración temporal (días) o permanente.

## Backend

- `publicUser` expone `suspended_until` y `suspended_permanent`.
- `userRepository.setAccountSuspension` actualiza solo los campos de
  suspensión, sin tocar puntos negativos.
- `superUserService.setUserSuspension` valida TOTP, objetivo, motivo y fecha.
- Ruta `POST /_super/users/:uid/suspension`.

## Frontend

- `UserActionsModal` (bottom-sheet, scroll interno) con secciones:
  Negocios, Repartidor, Cuenta (bloquear/desbloquear) y Eliminar.
- Las solicitudes de repartidor conservan descartar y WhatsApp dentro del
  modal.
- Tras cada acción se refresca la lista y el usuario seleccionado.

## Criterios de aceptación

- La card muestra únicamente nombre, teléfono, correo y chips de rol.
- Tocar cualquier parte de la card abre el modal.
- El modal permite asignar/quitar negocio, hacer/activar repartidor, cambiar
  nivel, bloquear/desbloquear y eliminar.
- Todas las acciones privilegiadas piden TOTP.
- La suspensión temporal expira sola y la permanente queda hasta desbloquear.
- `npm run lint`, `npm run build` y las pruebas de `super-users` pasan.
