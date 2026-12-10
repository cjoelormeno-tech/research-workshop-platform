// probity.config.ts: reglas que Claude debe cumplir en este repositorio.
//
// Probity (https://github.com/nizos/probity, licencia MIT) revisa cada escritura
// de archivo y cada comando ANTES de que ocurra, y lo bloquea si rompe una regla.
// Se activa desde .claude/settings.json. Las reglas propias están en harness/reglas/
// y tienen sus pruebas (npm test).
//
// Cuando se elija el stack, ajusta RUTAS_DE_CODIGO y COMANDO_DE_PRUEBAS.
import {
  defineConfig,
  enforceTdd,
  forbidCommandPattern,
  forbidContentPattern,
  requireCommand,
} from '@nizos/probity'

import { commitEtiquetado } from './harness/reglas/commit-etiquetado.ts'
import { protegerConfiguracion } from './harness/reglas/proteger-configuracion.ts'
import { rojoAntesDeProduccion } from './harness/reglas/rojo-antes-de-produccion.ts'

const RUTAS_DE_CODIGO: [string, ...string[]] = ['src/**', 'test/**', 'tests/**']
const COMANDO_DE_PRUEBAS = /\bnpm (run )?test\b|\bnpx vitest\b|\bpytest\b|\bnode --test\b/

// enforceTdd usa un validador con IA que reutiliza la sesión iniciada de Claude.
// En Claude Code en la web (CLAUDE_CODE_REMOTE=true) esa sesión no está disponible
// dentro del contenedor, y Probity bloquearía todo; ahí se usa la versión
// determinista. Para forzar un modo: PROBITY_TDD=ia o PROBITY_TDD=determinista.
const modoTdd =
  process.env.PROBITY_TDD ?? (process.env.CLAUDE_CODE_REMOTE === 'true' ? 'determinista' : 'ia')

const reglaTdd =
  modoTdd === 'ia'
    ? enforceTdd({
        instructions: (defaults) => `${defaults}

### Reglas del proyecto (Kent Beck: augmented coding y Tidy First)
- No mezcles cambios estructurales y conductuales en el mismo paso.
- No agregues funcionalidad que ninguna prueba pide, aunque parezca el siguiente paso razonable.`,
      })
    : rojoAntesDeProduccion({ comandoPruebas: COMANDO_DE_PRUEBAS })

export default defineConfig({
  rules: [
    // 1. TDD: prueba que falla primero, código mínimo, refactor en verde.
    { files: RUTAS_DE_CODIGO, rules: [reglaTdd] },

    // 2. Nada de trampas con las pruebas (señal de alarma de Kent Beck).
    {
      files: ['**/*.test.*', '**/*.spec.*', '**/test_*.py', '**/*_test.py'],
      rules: [
        forbidContentPattern({
          match: /\b(it|test|describe)\.(skip|only)\(|\bx(it|describe|test)\(|@pytest\.mark\.(skip|xfail)/,
          reason:
            'No desactives ni aísles pruebas (skip, only, xit, xfail). ' +
            'Si una prueba parece incorrecta, detente y consulta al usuario.',
        }),
      ],
    },

    // 3. Commit solo con la suite en verde después del último cambio.
    requireCommand({
      before: { kind: 'command', match: /\bgit\s+commit\b/ },
      command: COMANDO_DE_PRUEBAS,
      after: { kind: 'write' },
      reason:
        'Ejecuta toda la suite de pruebas después del último cambio y antes de hacer commit. ' +
        'Solo se hace commit con todas las pruebas en verde.',
    }),

    // 4. Commits etiquetados (Tidy First).
    commitEtiquetado,

    // 5. Sin secretos en el código (idea del hook de pre-commit de ECC).
    forbidContentPattern({
      match:
        /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bsk-ant-[A-Za-z0-9_-]{20,}|\bsk-[A-Za-z0-9]{32,}\b|\bAIza[0-9A-Za-z_-]{35}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}/,
      reason:
        'Parece una clave o un token real. Nunca escribas secretos en el código: usa variables ' +
        'de entorno (.env, que no se sube al repositorio) y deja solo nombres de ejemplo en .env.example.',
    }),

    // 6. No debilitar el linter ni el formateador (hook config-protection de ECC).
    protegerConfiguracion(),

    // 7. No saltarse verificaciones ni reescribir la historia compartida.
    forbidCommandPattern({
      match: /--no-verify/,
      reason: 'No te saltes las verificaciones de git. Corrige lo que falla.',
    }),
    forbidCommandPattern({
      match: /git\s+push\b.*(--force\b|--force-with-lease\b|\s-f\b)/,
      reason: 'No reescribas la historia remota. Pide confirmación al usuario si de verdad hace falta.',
    }),
  ],
})
