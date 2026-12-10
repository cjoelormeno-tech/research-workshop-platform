import { test } from 'node:test'
import assert from 'node:assert/strict'

import { indicaFallo, rojoAntesDeProduccion } from './rojo-antes-de-produccion.ts'

const regla = rojoAntesDeProduccion({ comandoPruebas: /\bnpm (run )?test\b/ })

const escribir = (path: string) => ({ kind: 'write' as const, path, content: 'x' })
const corrida = (output: string) => ({ kind: 'command' as const, command: 'npm test', output })
const commit = { kind: 'command' as const, command: 'git commit -m "[conductual] algo"', output: '' }
const conHistoria = (eventos: unknown[]) => ({ history: async () => eventos as never })

const ROJO = 'not ok 1 - inscribe al egresado\n# pass 0\n# fail 1'
const VERDE = 'ok 1 - inscribe al egresado\n# pass 1\n# fail 0'

test('deja pasar comandos', async () => {
  const resultado = await regla({ kind: 'command', command: 'ls' }, conHistoria([]))
  assert.equal(resultado.kind, 'pass')
})

test('deja pasar la escritura de archivos de prueba', async () => {
  const resultado = await regla(escribir('/repo/test/inscripcion.test.ts'), conHistoria([]))
  assert.equal(resultado.kind, 'pass')
})

test('bloquea código de producción si en la sesión no se vio ninguna prueba fallar', async () => {
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), conHistoria([]))
  assert.equal(resultado.kind, 'violation')
  assert.match(resultado.kind === 'violation' ? resultado.reason : '', /prueba que falle/)
})

test('deja pasar código de producción después de ver una prueba fallar', async () => {
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), conHistoria([corrida(ROJO)]))
  assert.equal(resultado.kind, 'pass')
})

test('deja pasar el refactor del mismo ciclo aunque las pruebas ya estén en verde', async () => {
  const historia = [corrida(ROJO), corrida(VERDE)]
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), conHistoria(historia))
  assert.equal(resultado.kind, 'pass')
})

test('un commit cierra el ciclo: después hace falta otra prueba en rojo', async () => {
  const historia = [corrida(ROJO), corrida(VERDE), commit]
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), conHistoria(historia))
  assert.equal(resultado.kind, 'violation')
})

test('una corrida en verde no cuenta como rojo', async () => {
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), conHistoria([corrida(VERDE)]))
  assert.equal(resultado.kind, 'violation')
})

test('bloquea si no hay historial de la sesión disponible', async () => {
  const resultado = await regla(escribir('/repo/src/inscripcion.ts'), {})
  assert.equal(resultado.kind, 'violation')
})

test('reconoce fallos de los ejecutores de pruebas más comunes', () => {
  assert.ok(indicaFallo('# pass 0\n# fail 2'), 'node --test')
  assert.ok(indicaFallo(' FAIL  test/a.test.ts > inscribe'), 'vitest y jest')
  assert.ok(indicaFallo('Tests:       1 failed, 3 passed, 4 total'), 'jest')
  assert.ok(indicaFallo('FAILED tests/test_a.py::test_inscribe'), 'pytest')
  assert.ok(indicaFallo('Exit code 1'), 'código de salida de Claude Code')
  assert.ok(indicaFallo("Error: Cannot find module './inscripcion.ts'"), 'aún no existe el módulo')
})

test('no confunde una corrida exitosa con un fallo', () => {
  assert.equal(indicaFallo('# pass 4\n# fail 0'), false)
  assert.equal(indicaFallo('Tests  4 passed (4)'), false)
  assert.equal(indicaFallo('4 passed in 0.12s'), false)
})
