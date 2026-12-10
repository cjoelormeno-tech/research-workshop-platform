# Seguridad y datos personales

Adaptado de `rules/common/security.md` de ECC (MIT) y ampliado para este proyecto.

## Contexto

El sistema trata datos personales de egresados (nombres, DNI, correos, teléfonos,
información de pago). En Perú los protege la Ley N.° 29733 y su reglamento
(D.S. N.° 016-2024-JUS). Las decisiones legales las toma la universidad; tu trabajo es que
el código no exponga datos y que pida solo lo necesario.

## Reglas permanentes

- **Nunca** pongas datos reales de egresados en el repositorio, en pruebas, en ejemplos, en
  registros (logs), en issues, en PR ni en mensajes de commit. El repositorio es público.
- Usa datos ficticios evidentes en pruebas y ejemplos (por ejemplo, "Egresada de Prueba",
  DNI `00000000`, correos `@example.com`).
- Pide solo los datos que la inscripción necesita (minimización). Cada dato nuevo que se
  pida al egresado es una decisión del cliente.
- Los archivos con datos reales van en `datos-privados/` (ignorada por git y bloqueada para
  lectura de Claude) o, mejor, fuera del repositorio.
- No registres datos personales en logs; registra identificadores internos.

## El recibo de pago

- El recibo lo emite **manualmente** un asistente de pagos humano. El sistema no emite
  recibos ni valida pagos por su cuenta: registra lo que el asistente confirma y muestra el
  estado al egresado.
- Toda acción del asistente sobre un pago queda registrada (quién, cuándo, qué cambió).

## Antes de cada commit

- [ ] Sin secretos en el código (claves, contraseñas, tokens); van en variables de entorno.
- [ ] Toda entrada del usuario validada.
- [ ] Consultas a la base de datos parametrizadas.
- [ ] Salida HTML escapada (sin XSS).
- [ ] Autenticación y autorización verificadas en cada operación protegida.
- [ ] Los mensajes de error no revelan datos internos ni personales.
- [ ] Sin datos reales de egresados en el cambio.

## Si encuentras un problema de seguridad

1. Detente.
2. Usa el agente `revisor-seguridad`.
3. Corrige lo crítico antes de seguir.
4. Si se expuso un secreto, avisa al usuario para rotarlo.
