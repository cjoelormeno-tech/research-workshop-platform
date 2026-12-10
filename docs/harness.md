# El harness del proyecto

Un *harness* es el conjunto de instrucciones, reglas, agentes, skills y hooks que guían a
Claude cuando trabaja en este repositorio. Este documento explica qué hay, de dónde salió y
cómo comprobar que funciona.

## Qué hay

| Pieza | Archivo | Qué hace |
|-------|---------|----------|
| Instrucciones principales | `CLAUDE.md` | Contexto del proyecto y reglas TDD/Tidy First de Kent Beck. |
| Plan de trabajo | `plan.md` | Historia actual y lista de pruebas; "go" implementa la siguiente. |
| Reglas | `.claude/rules/*.md` | Flujo XP, pruebas, git, estilo, seguridad y datos personales. |
| Agentes | `.claude/agents/revisor-codigo.md`, `revisor-seguridad.md` | Revisiones con contexto limpio al cerrar una historia. |
| Skill | `.claude/skills/verificacion-antes-de-pr/` | Informe LISTO / NO LISTO antes de abrir un PR. |
| Skills de la cuenta | `planificacion-xp`, `ciclo-tdd-augmented-coding`, `tidy-first-refactor` | Guardadas en la cuenta de Joel; no se duplican aquí. |
| Hook | `.claude/settings.json`, `probity.config.ts`, `harness/reglas/` | Probity revisa cada escritura y comando antes de que ocurra. |
| Permisos | `.claude/settings.json` | Pide confirmación antes de editar el harness; impide leer `.env` y `datos-privados/`. |

## Qué bloquea el hook

| Regla | Bloquea | Origen |
|-------|---------|--------|
| TDD | Código de producción (`src/`) sin una prueba vista en rojo. | Probity `enforceTdd` o regla propia `rojoAntesDeProduccion` |
| Sin trampas | `skip`, `only`, `xit`, `xfail` en pruebas. | Plantilla XP |
| Suite antes del commit | `git commit` sin ejecutar las pruebas después del último cambio. | Plantilla XP |
| Commits etiquetados | Commits sin `[estructural]` o `[conductual]`, o con ambos. | Plantilla XP (regla propia) |
| Sin secretos | Escribir claves privadas o tokens con formato real. | Idea del hook de pre-commit de ECC |
| Configuración protegida | Modificar la configuración existente del linter o del formateador. | Hook `config-protection` de ECC (regla propia) |
| Historia intacta | `--no-verify` y `git push --force`. | Plantilla XP y hook `block-no-verify` de ECC |

### Dos modos de la regla TDD

`enforceTdd` de Probity usa un validador con IA que reutiliza la sesión iniciada de Claude.
En Claude Code en la web esa sesión no existe dentro del contenedor: el validador falla y
Probity, que falla en modo cerrado, bloquearía toda escritura en `src/`, incluso la
correcta. Por eso `probity.config.ts` elige el modo:

- **Web** (`CLAUDE_CODE_REMOTE=true`): regla determinista `rojoAntesDeProduccion`. Lee el
  historial de la sesión y solo permite escribir código de producción si, desde el último
  commit, se vio una corrida de pruebas en rojo. Después del rojo permite el verde y el
  refactor del mismo ciclo; el commit cierra el ciclo.
- **Computadora local** (Claude Code con sesión iniciada): `enforceTdd` con IA, que además
  detecta código que va más allá de lo que pide la prueba. Consume algunos tokens.
- Para forzar un modo: variable de entorno `PROBITY_TDD=ia` o `PROBITY_TDD=determinista`.

La regla determinista es más permisiva que la de IA (no sabe si el código va más allá de
la prueba); esa parte la cubren `CLAUDE.md` y el agente `revisor-codigo`.

## Cómo se instala en cada sesión

- `harness/preparar-sesion.sh` (hook `SessionStart`) ejecuta `npm ci` si falta
  `node_modules`, así Probity sale de la versión fijada en `package-lock.json`.
- El hook `PreToolUse` ejecuta `npx --yes @nizos/probity@1.10.1`. Si la instalación falló,
  npx descarga esa misma versión.
- Requiere Node.js 22.18 o superior.

## Cómo comprobar que funciona

1. `npm test` ejecuta las pruebas de las reglas propias (`harness/reglas/*.test.ts`).
2. Pide a Claude, en una sesión de este repositorio, que cree `src/algo.ts` sin escribir
   antes una prueba. El hook debe bloquearlo con el mensaje "TDD (rojo primero)".
3. Pídele un commit sin etiqueta: debe bloquearlo con el mensaje de Tidy First.

## Qué se tomó de ECC y qué no

ECC (Everything Claude Code, https://github.com/affaan-m/ECC, versión 2.2.3, licencia MIT)
trae 72 agentes, 328 skills, 99 comandos, reglas para muchos lenguajes y un sistema de hooks
propio. No se instaló completo: se revisó y se tomó solo lo que sirve a este proyecto,
traducido al español y ajustado a TDD/XP. Cuando ECC y XP chocaban, ganó XP.

| Componente de ECC | Decisión | Motivo |
|-------------------|----------|--------|
| `agents/code-reviewer` | Adaptado como `revisor-codigo` | Su filtro de confianza evita revisiones con ruido. Se agregó la revisión de disciplina TDD y Tidy First. |
| `agents/security-reviewer` | Adaptado como `revisor-seguridad` | El sistema trata datos personales. Se agregó la Ley N.° 29733 y el rol del asistente de pagos. |
| `skills/verification-loop` | Adaptado como `verificacion-antes-de-pr` | Informe claro antes de cada PR. La cobertura pasa de meta a señal. |
| `rules/common/*` (estilo, pruebas, seguridad, git, flujo, agentes) | Adaptadas en `.claude/rules/` | Se reemplazaron los "conventional commits" por las etiquetas de Tidy First, y la planificación por adelantado por historias XP. |
| `skills/search-first` | Resumido en `flujo-xp.md` | Consultar documentación y librerías existentes antes de escribir utilidades. |
| `agents/tdd-guide` | Solo su lista de casos borde, en `pruebas.md` | Pedía suites completas y 80 % de cobertura; Beck pide una prueba a la vez. |
| Hook `config-protection` | Reescrito como regla de Probity | Una sola herramienta de hooks en lugar de dos. |
| `agents/planner`, `agents/architect` | No adoptados | Planifican todo por adelantado; chocan con `plan.md` + "go". Los reemplaza `planificacion-xp`. |
| Runtime de hooks de ECC (`hooks/hooks.json`, `scripts/hooks/`) | No adoptado | Decenas de scripts de terceros, pensados para instalarse en `~/.claude`; duplican lo que ya hace Probity. |
| Aprendizaje continuo, memoria de sesiones, orquestación multiagente, dashboards | No adoptados | No aportan a un proyecto pequeño y suman complejidad (YAGNI). |
| Agentes y skills de lenguajes y frameworks | Pendiente | Se evaluarán cuando se elija el stack (por ejemplo, `typescript-reviewer`, `database-reviewer`, `e2e-testing`). |

## Créditos

Ver `THIRD_PARTY_NOTICES.md`.
