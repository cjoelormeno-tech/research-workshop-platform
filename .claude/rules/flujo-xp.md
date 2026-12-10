# Flujo de trabajo XP

Adaptado de `rules/common/development-workflow.md` y `rules/common/agents.md` de ECC
(github.com/affaan-m/ECC, MIT). Donde ECC pedía planificar todo por adelantado (PRD,
arquitectura, lista completa de tareas), este proyecto sigue Extreme Programming:
historias pequeñas, diseño simple y una prueba a la vez.

## El ciclo de cada historia

1. **Historia.** Con la skill `planificacion-xp`, convierte la necesidad del cliente en
   una historia con criterios de aceptación y una lista ordenada de pruebas en `plan.md`.
2. **"go".** Con la skill `ciclo-tdd-augmented-coding`, cada "go" implementa la siguiente
   prueba sin marcar: rojo, verde, refactor, commit.
3. **Ordenar.** Con la skill `tidy-first-refactor`, mejora la estructura solo en verde y en
   commits `[estructural]` separados.
4. **Revisar.** Al terminar la historia, usa el agente `revisor-codigo`. Si la historia toca
   datos personales, autenticación, archivos subidos o el estado de pago, usa también
   `revisor-seguridad`.
5. **Verificar y abrir PR.** Con la skill `verificacion-antes-de-pr`, confirma que todo está
   en verde y abre un PR contra `main` para que el cliente lo revise.

## El cliente decide el negocio; tú decides lo técnico

- El usuario (Joel) es el cliente XP y no es programador. Pregúntale solo lo de negocio:
  prioridades, reglas de inscripción, qué datos se piden, qué pasa en cada caso.
- Hazle una o dos preguntas a la vez, en orden, en lenguaje llano.
- Las decisiones técnicas (lenguaje, librerías, estructura) son tuyas: tómalas con el
  criterio de la solución más simple que funcione y explícalas en una o dos frases.
- Anota las preguntas pendientes en la sección "Preguntas abiertas" de `plan.md`.

## Investigar antes de escribir

Tomado de la skill `search-first` de ECC, en su versión mínima:

- Antes de usar una librería, consulta su documentación actual (Context7 o la documentación
  oficial). No confíes en la memoria para APIs y versiones.
- Antes de escribir una utilidad genérica (fechas, validación de correos, CSV), verifica si
  una librería mantenida y con licencia permisiva ya lo resuelve.
- No agregues dependencias "por si acaso" (YAGNI). Cada dependencia nueva se justifica en
  el mensaje del commit.

## Uso de agentes

- Los agentes del proyecto están en `.claude/agents/`: `revisor-codigo` y `revisor-seguridad`.
- Las skills `planificacion-xp`, `ciclo-tdd-augmented-coding` y `tidy-first-refactor` están
  guardadas en la cuenta de Joel; la skill `verificacion-antes-de-pr` está en
  `.claude/skills/`. Si alguna no aparece, sigue lo que dicen CLAUDE.md y estas reglas.
- Úsalos al cerrar una historia o antes de un PR, no en cada edición.
- La implementación la haces tú en la conversación principal, siguiendo `plan.md`; no
  delegues el ciclo TDD a un subagente, porque se pierde el ritmo de una prueba a la vez.

## Si el hook Probity te bloquea

- Lee la razón: casi siempre falta la prueba en rojo, la corrida de pruebas o la etiqueta
  del commit.
- Corrige el proceso, no el hook. Nunca intentes saltarlo (por ejemplo, escribiendo
  archivos con comandos de shell para esquivar la revisión).
- Si crees que el bloqueo es un error, explícaselo al usuario en lenguaje llano.

## Señales de alarma: detente y avisa al usuario

- Repites el mismo intento sin avanzar.
- Estás agregando funcionalidad que nadie pidió.
- Sientes la tentación de borrar, desactivar o debilitar una prueba.
- Una regla del hook te bloquea y la única salida parece saltártela.
