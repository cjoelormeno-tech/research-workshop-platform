// Versión determinista de "primero una prueba que falle" (TDD de Kent Beck).
//
// Se usa donde el validador con IA de Probity (enforceTdd) no puede iniciar
// sesión, como en Claude Code en la web. Lee el historial de la sesión: solo
// permite escribir código de producción si, desde el último commit, se vio una
// corrida de pruebas en rojo. Después del rojo permite el verde y el refactor
// del mismo ciclo; el commit cierra el ciclo y exige un nuevo rojo.
import type { Rule, RuleContext } from '@nizos/probity'

import { esArchivoDePrueba } from './rutas.ts'

type EventoDeSesion = Awaited<ReturnType<NonNullable<RuleContext['history']>>>[number]

const ES_COMMIT = /\bgit\s+commit\b/

const SENALES_DE_FALLO: readonly RegExp[] = [
  /#\s*fail\s+[1-9]/, // node --test (TAP)
  /^\s*not ok\b/m, // TAP
  /\bFAIL(ED)?\b/, // vitest, jest, pytest
  /\b[1-9]\d*\s+(failed|failing)\b/, // jest, mocha, pytest
  /\bExit code [1-9]/, // Claude Code al terminar con error
  /Cannot find module|ERR_MODULE_NOT_FOUND|AssertionError/, // el módulo aún no existe
]

export function indicaFallo(salida: string): boolean {
  return SENALES_DE_FALLO.some((senal) => senal.test(salida))
}

export function rojoAntesDeProduccion(opciones: { comandoPruebas: RegExp }): Rule {
  const vioRojoEnEsteCiclo = (historia: readonly EventoDeSesion[]): boolean => {
    for (let i = historia.length - 1; i >= 0; i--) {
      const evento = historia[i]
      if (evento.kind !== 'command') continue
      if (ES_COMMIT.test(evento.command)) return false
      if (opciones.comandoPruebas.test(evento.command) && indicaFallo(evento.output)) return true
    }
    return false
  }

  return async (action, ctx) => {
    if (action.kind !== 'write' || esArchivoDePrueba(action.path)) return { kind: 'pass' }
    if (!ctx?.history) {
      return {
        kind: 'violation',
        reason: 'TDD: no se pudo leer el historial de la sesión para confirmar que hubo una prueba en rojo.',
      }
    }
    if (vioRojoEnEsteCiclo(await ctx.history())) return { kind: 'pass' }
    return {
      kind: 'violation',
      reason:
        'TDD (rojo primero): antes de tocar código de producción escribe una prueba que falle ' +
        'y ejecuta la suite para verla en rojo. Desde el último commit no se vio ninguna prueba en rojo.',
    }
  }
}
