// Tidy First (Kent Beck): cada commit declara si su cambio es estructural o
// conductual, y nunca mezcla ambos tipos.
import type { Rule } from '@nizos/probity'

const ES_COMMIT = /\bgit\s+commit\b/
const ESTRUCTURAL = /\[estructural\]/i
const CONDUCTUAL = /\[conductual\]/i

export const commitEtiquetado: Rule = (action) => {
  if (action.kind !== 'command' || !ES_COMMIT.test(action.command)) {
    return { kind: 'pass' }
  }
  const estructural = ESTRUCTURAL.test(action.command)
  const conductual = CONDUCTUAL.test(action.command)
  if (estructural && conductual) {
    return {
      kind: 'violation',
      reason:
        'Tidy First: no mezcles cambios estructurales y conductuales en el mismo commit. ' +
        'Haz primero el commit [estructural] y luego el [conductual].',
    }
  }
  if (estructural || conductual) return { kind: 'pass' }
  return {
    kind: 'violation',
    reason:
      'Tidy First: el mensaje del commit debe empezar con [estructural] o [conductual]. ' +
      'Ejemplo: git commit -m "[conductual] Rechazar inscripción sin recibo".',
  }
}
